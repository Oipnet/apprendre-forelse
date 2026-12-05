<?php

namespace App\Command;

use App\Compilation\CompilationStatus;
use App\Compilation\CompilationStore;
use App\Compilation\MercurePublisher;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Attribute\Option;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Le service « relais-compilation » : le compilateur n'a ni réseau ni base, il ne peut prévenir personne. Ce relais
 * guette les compilations qui avancent ou se terminent dans COMPILATIONS_DIR et publie chacune sur le hub Mercure, où
 * le navigateur l'attend (packages/runtime-laravel-rust/src/browser/serveur.ts). Il fait aussi le ménage : demandes
 * abandonnées, résultats les moins récemment lus au-delà de COMPILATIONS_MAX_MO.
 */
#[AsCommand(
    name: 'app:compilation:relais',
    description: 'Publie sur Mercure la progression et la fin des compilations Laravel Rust, et fait le ménage des résultats.',
)]
final readonly class CompilationRelayCommand
{
    public function __construct(
        private CompilationStore $store,
        private CompilationStatus $status,
        private MercurePublisher $mercure,
        #[Autowire(env: 'int:COMPILATIONS_MAX_MO')]
        private int $maxMo = 4096,
    ) {
    }

    public function __invoke(
        SymfonyStyle $io,
        #[Option('S\'arrêter après ce nombre de secondes (le conteneur redémarre)')]
        int $limite = 3600,
        #[Option('Faire le ménage une fois, sans rien publier, puis s\'arrêter')]
        bool $menage = false,
    ): int {
        if (!$this->store->isEnabled()) {
            $io->error('COMPILATIONS_DIR est vide : la compilation est éteinte.');
            // En service, on attend plutôt que de s'arrêter : un conteneur qui redémarre en boucle ferait échouer le
            // déploiement (docker compose up --wait) de tout le site.
            if (!$menage) {
                sleep(max(0, $limite));
            }

            return Command::FAILURE;
        }
        if ($menage) {
            $io->writeln(sprintf('%d résultat(s) effacé(s).', $this->store->purger($this->maxMo * 1_048_576)));

            return Command::SUCCESS;
        }
        if (!$this->mercure->isEnabled()) {
            $io->warning('MERCURE_INTERNAL_URL ou MERCURE_JWT_SECRET est vide : rien n\'est publié, le navigateur interroge l\'adresse de suivi.');
        }

        $fin = time() + $limite;
        $prochainMenage = 0;
        // Les résultats déjà là au démarrage ont été publiés (ou attendus) par le relais précédent.
        $vus = array_fill_keys(array_keys($this->store->terminesDepuis(0)), true);
        $depuis = time() - 1;
        // La dernière progression publiée de chaque compilation en cours (date de son fichier).
        $publies = [];
        while (time() < $fin) {
            $maintenant = time();
            // PHP garde en cache les dates des fichiers : sans cela, une compilation terminée resterait invisible.
            clearstatcache();
            foreach ($this->store->terminesDepuis($depuis) as $empreinte => $resultat) {
                if (isset($vus[$empreinte])) {
                    continue;
                }
                $vus[$empreinte] = true;
                $this->mercure->publish(CompilationStatus::sujet($empreinte), $this->status->termine($empreinte, $resultat));
            }
            if ($this->mercure->isEnabled()) {
                foreach ($this->store->progresDepuis($depuis) as $empreinte => $date) {
                    // Le fichier change plusieurs fois par seconde : sa date (à la seconde) ne suffit pas, son contenu dit.
                    $etat = $this->status->enCours($empreinte, 0);
                    $signature = md5(json_encode($etat, \JSON_THROW_ON_ERROR));
                    if (isset($vus[$empreinte]) || ($publies[$empreinte] ?? null) === $signature) {
                        continue;
                    }
                    $publies[$empreinte] = $signature;
                    $this->mercure->publish(CompilationStatus::sujet($empreinte), $etat);
                }
            }
            // Une seconde de recouvrement : un résultat écrit pendant le relevé n'est pas perdu.
            $depuis = $maintenant - 1;
            if ($maintenant >= $prochainMenage) {
                $effaces = $this->store->purger($this->maxMo * 1_048_576);
                if ($effaces > 0) {
                    $io->writeln(sprintf('Ménage : %d résultat(s) effacé(s).', $effaces));
                }
                $vus = array_intersect_key($vus, $this->store->terminesDepuis(0));
                $publies = array_intersect_key($publies, $this->store->progresDepuis(0));
                $prochainMenage = $maintenant + 600;
            }
            usleep(250_000);
        }

        return Command::SUCCESS;
    }
}
