//! Stub of `tokio::process` for wasm32-wasip2: every spawn fails with `Unsupported`.
use crate::io::{AsyncRead, AsyncWrite, ReadBuf};
use std::ffi::OsStr;
use std::io;
use std::path::Path;
use std::pin::Pin;
use std::process::{ExitStatus, Output, Stdio};
use std::task::{Context, Poll};

fn unsupported() -> io::Error {
    io::Error::new(io::ErrorKind::Unsupported, "processes are not available in the browser")
}

/// Stub command.
#[derive(Debug)]
pub struct Command { std: std::process::Command }

impl Command {
    /// new
    pub fn new<S: AsRef<OsStr>>(program: S) -> Command { Command { std: std::process::Command::new(program) } }
    /// arg
    pub fn arg<S: AsRef<OsStr>>(&mut self, arg: S) -> &mut Command { self.std.arg(arg); self }
    /// args
    pub fn args<I, S>(&mut self, args: I) -> &mut Command where I: IntoIterator<Item = S>, S: AsRef<OsStr> { self.std.args(args); self }
    /// env
    pub fn env<K: AsRef<OsStr>, V: AsRef<OsStr>>(&mut self, key: K, val: V) -> &mut Command { self.std.env(key, val); self }
    /// envs
    pub fn envs<I, K, V>(&mut self, vars: I) -> &mut Command where I: IntoIterator<Item = (K, V)>, K: AsRef<OsStr>, V: AsRef<OsStr> { self.std.envs(vars); self }
    /// env_remove
    pub fn env_remove<K: AsRef<OsStr>>(&mut self, key: K) -> &mut Command { self.std.env_remove(key); self }
    /// env_clear
    pub fn env_clear(&mut self) -> &mut Command { self.std.env_clear(); self }
    /// current_dir
    pub fn current_dir<P: AsRef<Path>>(&mut self, dir: P) -> &mut Command { self.std.current_dir(dir); self }
    /// stdin
    pub fn stdin<T: Into<Stdio>>(&mut self, cfg: T) -> &mut Command { self.std.stdin(cfg); self }
    /// stdout
    pub fn stdout<T: Into<Stdio>>(&mut self, cfg: T) -> &mut Command { self.std.stdout(cfg); self }
    /// stderr
    pub fn stderr<T: Into<Stdio>>(&mut self, cfg: T) -> &mut Command { self.std.stderr(cfg); self }
    /// kill_on_drop
    pub fn kill_on_drop(&mut self, _: bool) -> &mut Command { self }
    /// process_group
    pub fn process_group(&mut self, _: i32) -> &mut Command { self }
    /// as_std
    pub fn as_std(&self) -> &std::process::Command { &self.std }
    /// as_std_mut
    pub fn as_std_mut(&mut self) -> &mut std::process::Command { &mut self.std }
    /// spawn
    pub fn spawn(&mut self) -> io::Result<Child> { Err(unsupported()) }
    /// output
    pub async fn output(&mut self) -> io::Result<Output> { Err(unsupported()) }
    /// status
    pub async fn status(&mut self) -> io::Result<ExitStatus> { Err(unsupported()) }
}

impl From<std::process::Command> for Command {
    fn from(std: std::process::Command) -> Command { Command { std } }
}

#[derive(Debug)]
enum Never {}

/// Stub child (never constructed).
#[derive(Debug)]
pub struct Child {
    /// stdin
    pub stdin: Option<ChildStdin>,
    /// stdout
    pub stdout: Option<ChildStdout>,
    /// stderr
    pub stderr: Option<ChildStderr>,
    never: Never,
}

impl Child {
    /// id
    pub fn id(&self) -> Option<u32> { match self.never {} }
    /// start_kill
    pub fn start_kill(&mut self) -> io::Result<()> { match self.never {} }
    /// kill
    pub async fn kill(&mut self) -> io::Result<()> { match self.never {} }
    /// wait
    pub async fn wait(&mut self) -> io::Result<ExitStatus> { match self.never {} }
    /// try_wait
    pub fn try_wait(&mut self) -> io::Result<Option<ExitStatus>> { match self.never {} }
    /// wait_with_output
    pub async fn wait_with_output(self) -> io::Result<Output> { match self.never {} }
}

macro_rules! pipe {
    ($name:ident) => {
        /// Stub pipe (never constructed).
        #[derive(Debug)]
        pub struct $name { never: Never }
        impl AsyncRead for $name {
            fn poll_read(self: Pin<&mut Self>, _: &mut Context<'_>, _: &mut ReadBuf<'_>) -> Poll<io::Result<()>> { match self.never {} }
        }
        impl AsyncWrite for $name {
            fn poll_write(self: Pin<&mut Self>, _: &mut Context<'_>, _: &[u8]) -> Poll<io::Result<usize>> { match self.never {} }
            fn poll_flush(self: Pin<&mut Self>, _: &mut Context<'_>) -> Poll<io::Result<()>> { match self.never {} }
            fn poll_shutdown(self: Pin<&mut Self>, _: &mut Context<'_>) -> Poll<io::Result<()>> { match self.never {} }
        }
    };
}
pipe!(ChildStdin);
pipe!(ChildStdout);
pipe!(ChildStderr);
