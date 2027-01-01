const fs = require("fs"),
  file = __dirname + "/../trace.html";
let html = fs.readFileSync(file, "utf8");
let a = html.indexOf("/* ENGINE_START */"),
  b = html.indexOf("/* ENGINE_END */");
if (a < 0 || b < a) throw Error("engine markers missing");
fs.writeFileSync(
  file,
  html.slice(0, a) +
    "/* ENGINE_START */\n" +
    fs.readFileSync(__dirname + "/core.js", "utf8") +
    html.slice(b),
);
