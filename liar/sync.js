const fs = require("node:fs");
const file = __dirname + "/index.html";
const html = fs.readFileSync(file, "utf8");
const first = html.indexOf("<script>");
const last = html.indexOf("</script>", first);
if (first < 0 || last < first) throw Error("missing game engine");
fs.writeFileSync(
  file,
  html.slice(0, first + 8) +
    "\n" +
    fs.readFileSync(__dirname + "/game.js", "utf8") +
    html.slice(last),
);
