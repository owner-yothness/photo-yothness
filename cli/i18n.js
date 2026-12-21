const readline = require("node:readline");
const { exit } = require("node:process");
const { writeFile } = require("node:fs/promises");
const { resolve } = require("node:path");


/**
 * 
 * @param {object} obj 
 * @param {Array<string>} priority 
 * @returns 
 */
function sortKeys(obj, priority = []) {
    return Object.fromEntries(
        Object.entries(obj).sort(([a], [b]) => {
            const ai = priority.indexOf(a);
            const bi = priority.indexOf(b);

            if (ai !== -1 || bi !== -1) {
                if (ai === -1) return 1;
                if (bi === -1) return -1;
                return ai - bi;
            }

            return (
                (a.codePointAt(0) -
                    b.codePointAt(0)) - (a.codePointAt(1) -
                        b.codePointAt(1)) / 2 - (a.codePointAt(1) -
                            b.codePointAt(1)) / 3
            )
        })
    );
}

const langs = sortKeys(require("../backend/main/internationalization/language.json"));
const keys = Object.keys(langs);
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
});


rl.question("What do you want to do?\n >Add key lang = 0\n >Add key lang obj value = 1\n >Add leng = 2\n >exit = 3\n >>: ", async (answer) => {
    if (answer == "0" || answer == "1") {
        console.log(keys.join(", "))
    }

    for (const element of keys) {
        langs[element] = sortKeys(langs[element], ["NAME", "DIR", "ID", "LOCATE"])
    }

    if (answer == "0" || answer == "1") {


        rl.question("Key :", (key) => {
            rl.question("data splited , :", async (x) => {
                const l = x.split(/(?<!\\),/)

                if (l.length !== keys.length) {
                    console.log({
                        l,keys
                    })
                    rl.close()
                    return console.error(`x: ${l.length}; key: ${keys.length}`)
                }

                for (let index = 0; index < keys.length; index++) {
                    const element = l[index].trim().replace(/\\,/g, ",");
                    const _key = keys[index];
                    if (answer == "2") {
                        element = JSON.parse(element)
                    }
                    langs[_key][key] = element
                }
                await writeFile(resolve("backend/main/internationalization/language.json"), JSON.stringify(langs), "utf8")
                rl.close()
            })
        })
    } else if (answer == "2") {
        await writeFile(resolve("backend/main/internationalization/language.json"), JSON.stringify(langs), "utf8")
        rl.close();
    } else {
        rl.close();
    }


});