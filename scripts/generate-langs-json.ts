import axios from "axios";
import fs from "node:fs";
import { load } from "js-yaml";

const LANGS_FILEPATH = "./src/common/languageColors.json";

//Retrieve languages from github linguist repository yaml file
//@ts-ignore
const response = await axios.get(
  "https://raw.githubusercontent.com/github/linguist/master/lib/linguist/languages.yml",
);

//and convert them to a JS Object
const languages = load(response.data);

const languageColors: Record<string, any> = {};

//Filter only language colors from the whole file
Object.keys(languages).forEach((lang) => {
  languageColors[lang] = languages[lang].color;
});

//Debug Print
//console.dir(languageColors);
fs.writeFileSync(LANGS_FILEPATH, JSON.stringify(languageColors, null, "    "));
