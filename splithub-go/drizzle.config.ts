import { defineConfig } from 'drizzle-kit';
import fs from 'fs';
import path from 'path';

/**
 * Function to get the path to the local D1 database.
 * @param dbIdentifier Database identifier (optional - will find first .sqlite file if not provided).
 * @returns Database path in `file:///` format.
 */
function getLocalD1DB(dbIdentifier?: string): string {
	try {
		// Path to the Miniflare folder
		const basePath = path.resolve('.wrangler/state/v3/d1/miniflare-D1DatabaseObject');

		// Check if the folder exists
		if (!fs.existsSync(basePath)) {
			console.warn(`Database folder not found: ${basePath}`);
			console.warn('Make sure to run "wrangler dev" first to create the local database');
			throw new Error(`Database folder not found: ${basePath}`);
		}

		// Look for SQLite file in the folder
		const files = fs.readdirSync(basePath);
		console.log('Available database files:', files.filter(f => f.endsWith('.sqlite')));

		let dbFile: string | undefined;

		if (dbIdentifier) {
			// Try to find file with specific identifier
			dbFile = files.find((file) => file.startsWith(dbIdentifier) && file.endsWith('.sqlite'));
		}

		if (!dbFile) {
			// Fallback: find any .sqlite file
			dbFile = files.find((file) => file.endsWith('.sqlite'));
		}

		// Check if we found the file
		if (!dbFile) {
			throw new Error(`No SQLite database file found in ${basePath}. Available files: ${files.join(', ')}`);
		}

		console.log(`Using database file: ${dbFile}`);

		// Form the file path
		const dbPath = path.join(basePath, dbFile);

		// Return correct path in `file:///` format
		const formattedPath = `file:///${dbPath.replace(/\\/g, '/')}`;
		console.log(`Database URL: ${formattedPath}`);
		return formattedPath;
	} catch (err) {
		const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
		console.error(`Error finding database: ${errorMessage}`);
		process.exit(1); // Exit with error
	}
}

// Define configuration for Drizzle Kit
export default defineConfig({
	dialect: 'sqlite',
	schema: './src/schema.ts',
	out: './drizzle',
	dbCredentials: {
		// Connection to local database (will auto-detect the first .sqlite file)
		url: getLocalD1DB(), // Will find any .sqlite file or use specific identifier
	},
	verbose: true,
	strict: true,
});
