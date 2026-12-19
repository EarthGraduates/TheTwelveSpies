const server = Bun.spawn(["bun", "run", "--filter", "@tts/server", "dev"], {
  stdout: "inherit",
  stderr: "inherit",
  stdin: "inherit",
});

const web = Bun.spawn(["bun", "run", "--filter", "@tts/web", "dev"], {
  stdout: "inherit",
  stderr: "inherit",
  stdin: "inherit",
});

process.on("SIGINT", () => {
  server.kill();
  web.kill();
  process.exit(0);
});

await Promise.race([server.exited, web.exited]);
