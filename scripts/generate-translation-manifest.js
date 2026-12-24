#!/usr/bin/env node

/**
 * Generate translation manifest by scanning all elements for translation files
 * This creates a registry of which components support which languages to prevent 404s
 */

const fs = require("fs");
const path = require("path");

function generateTranslationManifest() {
  const manifest = {};
  const elementsDir = path.join(__dirname, "..", "elements");

  console.log("🔍 Scanning for translation files...");

  if (!fs.existsSync(elementsDir)) {
    console.error("❌ Elements directory not found:", elementsDir);
    return;
  }

  const elements = fs.readdirSync(elementsDir);
  let totalFiles = 0;
  let elementsWithTranslations = 0;
  const languageSet = new Set();

  elements.forEach((elementDir) => {
    const elementPath = path.join(elementsDir, elementDir);

    // Skip if not a directory
    if (!fs.statSync(elementPath).isDirectory()) {
      return;
    }

    const localesPath = path.join(elementPath, "locales");

    if (fs.existsSync(localesPath)) {
      const files = fs.readdirSync(localesPath);
      const translationFiles = files.filter((f) => f.endsWith(".json"));

      if (translationFiles.length > 0) {
        elementsWithTranslations++;

        // Group files by namespace
        const namespaces = {};

        translationFiles.forEach((file) => {
          totalFiles++;
          // Parse filename: namespace.language.json
          const parts = file.split(".");
          if (parts.length >= 3) {
            const language = parts[parts.length - 2]; // second to last part
            const namespace = parts.slice(0, -2).join("."); // everything before language and .json

            if (!namespaces[namespace]) {
              namespaces[namespace] = [];
            }
            namespaces[namespace].push(language);
            languageSet.add(language);
          }
        });

        // Add to manifest
        Object.keys(namespaces).forEach((namespace) => {
          manifest[namespace] = [...new Set(namespaces[namespace])].sort();
        });
      }
    }
  });

  // Generate the manifest files
  const manifestDir = path.join(
    __dirname,
    "..",
    "elements",
    "i18n-manager",
    "lib",
  );
  const manifestPath = path.join(manifestDir, "translation-manifest.json");

  // Ensure directory exists
  if (!fs.existsSync(manifestDir)) {
    fs.mkdirSync(manifestDir, { recursive: true });
  }

  const sortedLanguages = Array.from(languageSet).sort();

  // Almost every namespace is translated into the same full set of
  // languages, so each distinct language list is written once in
  // languageSets and a namespace points at its list by index. Every
  // non-English visitor downloads and parses this file (i18n-manager
  // loadTranslationManifest); repeating ~100 codes for each of ~430
  // namespaces made it about 500KB, this keeps it near 20KB. i18n-manager
  // expands the indexes back into shared arrays when it loads the file.
  const languageSets = [];
  const setIndex = new Map();
  const compact = {};
  Object.keys(manifest)
    .sort()
    .forEach((namespace) => {
      const key = manifest[namespace].join(",");
      if (!setIndex.has(key)) {
        setIndex.set(key, languageSets.length);
        languageSets.push(manifest[namespace]);
      }
      compact[namespace] = setIndex.get(key);
    });

  // Codes people's browsers send for a language whose files carry another
  // code (`nn` reads `nb`, `fil` reads `tl`), from the language registry.
  // Only codes with no files of their own and no base language that has some.
  const registry = JSON.parse(
    fs.readFileSync(path.join(manifestDir, "languages.json"), "utf8"),
  ).languages;
  const aliases = {};
  Object.keys(registry)
    .sort()
    .forEach((code) => {
      const { locale, aliases: others } = registry[code];
      (others || []).forEach((alias) => {
        if (
          languageSet.has(locale) &&
          !languageSet.has(alias) &&
          !languageSet.has(alias.split("-")[0])
        ) {
          aliases[alias.toLowerCase()] = locale;
        }
      });
    });

  // Create the JSON manifest
  // NOTE: Intentionally omit timestamps to keep this file deterministic between builds
  // and avoid needless commits during local testing.
  const jsonManifest = {
    _meta: {
      elementsScanned: elements.length,
      elementsWithTranslations: elementsWithTranslations,
      translationFilesFound: totalFiles,
      languagesSupported: sortedLanguages,
    },
    aliases: aliases,
    languageSets: languageSets,
    manifest: compact,
  };

  // Write the JSON file
  fs.writeFileSync(manifestPath, JSON.stringify(jsonManifest, null, 2));

  console.log("\n✅ Translation manifest JSON generated successfully!");
  console.log(`   📍 Location: ${manifestPath}`);
  console.log(`   🌍 Languages found: ${sortedLanguages.join(", ")}`);

  // Show language popularity
  const languageCounts = {};
  Object.values(manifest).forEach((languages) => {
    languages.forEach((lang) => {
      languageCounts[lang] = (languageCounts[lang] || 0) + 1;
    });
  });

  const popularLanguages = Object.entries(languageCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10);

  console.log("\n🏆 Most supported languages:");
  popularLanguages.forEach(([lang, count]) => {
    const percentage = ((count / Object.keys(manifest).length) * 100).toFixed(
      1,
    );
    console.log(`   ${lang}: ${count} components (${percentage}%)`);
  });
}

// Run the generator
if (require.main === module) {
  generateTranslationManifest();
}

module.exports = { generateTranslationManifest };
