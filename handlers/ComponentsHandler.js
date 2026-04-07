const { readdirSync, existsSync } = require("fs");
const path = require("path");

class ComponentsHandler {
    client;

    constructor(client) {
        this.client = client;
    }

    load = () => {
        const componentsPath = path.join(__dirname, "../components");
        if (!existsSync(componentsPath)) {
            console.log("No components directory found.");
            return;
        }

        for (const directory of readdirSync(componentsPath)) {
            const dirPath = path.join(componentsPath, directory);
            for (const file of readdirSync(dirPath).filter((f) => f.endsWith(".js"))) {
                try {
                    const modulePath = path.join(dirPath, file);
                    const moduleInfo = require(modulePath);

                    if (!moduleInfo) continue;

                    if (!moduleInfo.customId || !moduleInfo.type || !moduleInfo.execute) {
                        console.error("Unable to load the button/select/modal component " + file);
                        continue;
                    }

                    switch (moduleInfo.type) {
                        case "button": {
                            this.client.collection.components.buttons.set(moduleInfo.customId, moduleInfo);
                            break;
                        }
                        default: {
                            console.error("Invalid component type: " + file);
                            continue;
                        }
                    }

                    console.log(`✅ Loaded component (type: ${moduleInfo.type}): ` + file);
                } catch (err) {
                    console.error("❌ Unable to load a component from the path: " + file, err);
                }
            }
        }

        const componentsCollection = this.client.collection.components;
        console.log(
            `✅ Successfully loaded ${componentsCollection.buttons.size} components.`
        );
    };

    reload = () => {
        this.client.collection.components.buttons.clear();
        this.load();
    };
}

module.exports = ComponentsHandler;
