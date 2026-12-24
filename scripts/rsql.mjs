import { sqlq } from "./sql.mjs";
const rows = await sqlq(process.argv[2]);
console.log(JSON.stringify(rows, null, 1).slice(0, 8000));
