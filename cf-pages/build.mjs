import {cpSync, writeFileSync} from "node:fs";
cpSync("../docs", "./dist", {recursive: true});
writeFileSync("./dist/_routes.json", JSON.stringify({version: 1, include: ["/api/room"], exclude: []}));
