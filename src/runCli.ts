import * as fsSync from "node:fs";
import * as fs from "node:fs/promises";
import { createRequire } from "node:module";
import { validate } from "package-json-validator";
import { formatIssues, parseStandardArgv } from "parse-standard-args";
import { z } from "zod";

interface PackageJson {
	version: string;
}

// Read at runtime, as the release build happens before the version is bumped.
const require = createRequire(import.meta.url);
const packageJson = require("../package.json") as PackageJson;

const settings = {
	description: "Validate package.json files",
	name: "package-json-validator-cli",
	options: z.object({
		filename: z.string().default("package.json").meta({
			description: "package.json file to validate",
			short: "f",
		}),
		quiet: z.boolean().default(false).meta({
			description: "less output",
			short: "q",
		}),
	}),
	strict: "warn" as const,
	version: packageJson.version,
};

export async function runCli(args: string[]) {
	const parsed = parseStandardArgv(args, settings);

	if (parsed.type === "help" || parsed.type === "version") {
		console.log(parsed.text);
		return 0;
	}

	if (parsed.warnings.length) {
		console.error(formatIssues(parsed.warnings));
	}

	if (parsed.type === "error") {
		console.error(parsed.text);
		return 1;
	}

	const options = parsed.values;

	if (!fsSync.existsSync(options.filename)) {
		console.error("File does not exist: " + options.filename);
		return 1;
	}

	const contents = (await fs.readFile(options.filename)).toString();
	const errorMessages = getErrorMessages(contents);

	if (errorMessages.length) {
		console.error(options.filename + " is NOT valid");
		console.error(errorMessages.map((message) => `- ${message}`).join("\n"));
		return 1;
	}

	if (!options.quiet) {
		console.log(options.filename + " is valid");
	}

	return 0;
}

function getErrorMessages(contents: string) {
	try {
		return validate(contents).errorMessages;
	} catch (error) {
		// validate throws an error if the contents aren't a JSON object
		return [(error as Error).message];
	}
}
