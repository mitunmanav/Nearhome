/** Reads one line of a key from the terminal without showing what was typed. */
export function askSecretly(question) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error("Run this in a terminal window, so that you can type the key.");
  stdout.write(question);
  stdin.setRawMode(true);
  stdin.setEncoding("utf8");
  stdin.resume();
  return new Promise((resolve, reject) => {
    let typed = "";
    const done = () => {
      stdin.off("data", read);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
    };
    const read = (text) => {
      // Some terminals put marks around pasted text.
      for (const letter of text.replace(/\x1b\[20[01]~/g, "")) {
        if (letter === "\r" || letter === "\n") {
          done();
          return resolve(typed.trim());
        }
        if (letter === "\x03") {
          done();
          return reject(new Error("Stopped. Nothing was changed."));
        }
        if (letter === "\b" || letter === "\x7f") typed = typed.slice(0, -1);
        else if (letter >= " ") typed += letter;
      }
    };
    stdin.on("data", read);
  });
}
