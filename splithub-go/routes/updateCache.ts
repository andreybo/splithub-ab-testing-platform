// src/routes/updateCache.ts
import { Env } from '../src/types';
import { DatabaseService } from '../src/services/databaseService';

interface VariantData {
	variant_id: string;
	name: string;
	full_url: string;
	page_path: string;
}

interface TestDataWithVariants {
	test_id: string;
	website_id: string;
	page_path: string;
	name: string;
	traffic_percentage: number;
	status: string;
	test_type: string;
	variants_amount: number;
	created_at: string;
	is_deleted: boolean;
	full_url: string;
	frozen?: string;
	variants: VariantData[];
}

interface WebsiteData {
	website_id: string;
	domain: string;
	active_tests?: number;
	last_activity?: string;
}

interface TestWithVariantRow {
	domain: string;
	test_id?: string;
	page_path?: string;
	name?: string;
	traffic_percentage?: number;
	status?: string;
	test_type?: string;
	variants_amount?: number;
	created_at?: string;
	full_url?: string;
	frozen?: string;
	variant_id?: string;
	variant_name?: string;
	variant_full_url?: string;
	variant_page_path?: string;
}

interface FlattenedTest {
	test_id: string;
	variants: VariantData[];
}

export async function handleCacheUpdateRequest(request: Request, env: Env): Promise<Response> {
	const dbService = new DatabaseService(env);
	const url = new URL(request.url);
	const segments = url.pathname.split('/').filter(Boolean);

	if (segments.length < 2) {
		return new Response('Missing website_id in URL', { status: 400 });
	}

	const website_id = segments[1];

	try {
		// Function to update cache for one website with timeout
		const updateCacheForWebsite = async (currentWebsiteId: string): Promise<void> => {
			const timeoutPromise = new Promise<never>((_, reject) => {
				setTimeout(() => reject(new Error('Cache update timeout')), 1500); // 1.5 second timeout for individual websites
			});

			return Promise.race([updateCacheForWebsiteInternal(currentWebsiteId), timeoutPromise]);
		};

		// Internal function to update cache for one website
		const updateCacheForWebsiteInternal = async (currentWebsiteId: string): Promise<void> => {
			// Single optimized query to get website data with tests and variants
			const testsWithVariants = await dbService.query<TestWithVariantRow>(
				`SELECT 
					w.domain,
					t.test_id, t.page_path, t.name, t.traffic_percentage, t.status, 
					t.test_type, t.variants_amount, t.created_at, t.full_url, t.frozen,
					tv.variant_id, tv.name as variant_name, tv.full_url as variant_full_url, tv.page_path as variant_page_path
				FROM websites w
				LEFT JOIN tests t ON w.website_id = t.website_id 
					AND t.status IN ('active', 'in progress') 
					AND t.is_deleted = 0
				LEFT JOIN test_variants tv ON t.test_id = tv.test_id
				WHERE w.website_id = ?
				ORDER BY t.test_id`,
				[currentWebsiteId],
			);

			if (!testsWithVariants || testsWithVariants.length === 0) {
				throw new Error(`Website ${currentWebsiteId} not found`);
			}

			const rawDomain = testsWithVariants[0].domain;
			const normalizedDomain = rawDomain.startsWith('www.') ? rawDomain.substring(4) : rawDomain;
			const domains = [normalizedDomain];

			// Group tests and variants efficiently
			const testsMapping: { [page_path: string]: TestDataWithVariants } = {};
			const testGroups = new Map<string, TestDataWithVariants>();

			testsWithVariants.forEach((row) => {
				// Skip rows without test data (website exists but no active tests)
				if (!row.test_id) return;

				if (!testGroups.has(row.test_id)) {
					testGroups.set(row.test_id, {
						test_id: row.test_id,
						website_id: currentWebsiteId,
						page_path: row.page_path || '',
						name: row.name || '',
						traffic_percentage: row.traffic_percentage || 100,
						status: row.status || '',
						test_type: row.test_type || '',
						variants_amount: row.variants_amount || 0,
						created_at: row.created_at || '',
						is_deleted: false,
						full_url: row.full_url || '',
						frozen: row.frozen,
						variants: [],
					});
				}

				if (row.variant_id) {
					const test = testGroups.get(row.test_id);
					if (test) {
						test.variants.push({
							variant_id: row.variant_id,
							name: row.variant_name || '',
							full_url: row.variant_full_url || '',
							page_path: row.variant_page_path || '',
						});
					}
				}
			});

			// Build tests mapping
			testGroups.forEach((test) => {
				testsMapping[test.page_path] = test;
			});

			console.log(`Website ${currentWebsiteId} (${normalizedDomain}) has ${testGroups.size} active tests`);

			// Build the payload containing domain information and tests mapping
			const payload = {
				website_id: currentWebsiteId,
				domain: normalizedDomain,
				domains,
				tests: testsMapping,
			};

			// Parallel cache operations for better performance
			const cacheOperations = [
				env.exredis.put(`cached_data:${currentWebsiteId}:tests`, JSON.stringify(payload), { expirationTtl: 7200 }),
				env.exredis.put(`cached_data:${currentWebsiteId}:domains`, JSON.stringify(domains), { expirationTtl: 86400 }),
			];

			// Add flattened test paths cache if there are tests
			if (Object.keys(testsMapping).length > 0) {
				const flattenedTests: { [key: string]: FlattenedTest } = {};
				Object.keys(testsMapping).forEach((path) => {
					flattenedTests[path] = {
						test_id: testsMapping[path].test_id,
						variants: testsMapping[path].variants,
					};
				});
				cacheOperations.push(
					env.exredis.put(`cached_data:${currentWebsiteId}:test_paths`, JSON.stringify(flattenedTests), { expirationTtl: 7200 }),
				);
			}

			// CRITICAL: Create split_cache entries that the middleware expects
			// This is the cache format the middleware looks for: split_cache:{websiteId}:{domain}
			domains.forEach((domain) => {
				const splitCacheKey = `split_cache:${currentWebsiteId}:${domain}`;
				const hasTests = Object.keys(testsMapping).length > 0;

				const splitCacheData = {
					status: hasTests ? 200 : 403, // 403 when no tests (domain blocked)
					data: hasTests
						? {
								website_id: currentWebsiteId,
								domain: domain,
								tests: testsMapping,
								has_tests: true,
							}
						: {
								website_id: currentWebsiteId,
								domain: domain,
								message: 'No active tests found in cache',
								has_tests: false,
							},
					timestamp: Date.now(),
				};
				cacheOperations.push(env.exredis.put(splitCacheKey, JSON.stringify(splitCacheData), { expirationTtl: 7200 }));
			});

			await Promise.all(cacheOperations);
			console.log(`Cache updated for website ${currentWebsiteId}`);
		};

		if (website_id === 'all') {
			// Fetch all websites from the DB with priority for active ones
			const allWebsites = await dbService.query<WebsiteData>(
				`SELECT DISTINCT w.website_id, w.domain, 
				 COUNT(t.test_id) as active_tests,
				 MAX(ae.timestamp) as last_activity
				 FROM websites w
				 LEFT JOIN tests t ON w.website_id = t.website_id AND t.status IN ('active', 'in progress') AND t.is_deleted = 0
				 LEFT JOIN analytics_events ae ON w.website_id = ae.website_id AND ae.timestamp > datetime('now', '-7 days')
				 GROUP BY w.website_id, w.domain
				 ORDER BY active_tests DESC, last_activity DESC NULLS LAST`,
			);

			if (!allWebsites) {
				console.error('Error fetching all websites');
				return new Response('Internal Server Error fetching all websites', { status: 500 });
			}

			// Aggressive timeout handling
			const BATCH_SIZE = 5; // Smaller batches
			const MAX_EXECUTION_TIME = 18000; // 18 seconds max (leave buffer)
			const INDIVIDUAL_TIMEOUT = 2000; // 2 seconds per website
			const startTime = Date.now();
			let updatedCount = 0;
			let errorCount = 0;
			let timeoutCount = 0;

			console.log(`Starting cache update for ${allWebsites.length} websites with ${MAX_EXECUTION_TIME}ms timeout`);

			// Process in smaller batches with aggressive timeout
			for (let i = 0; i < allWebsites.length; i += BATCH_SIZE) {
				// Check if we're approaching time limit
				const elapsedTime = Date.now() - startTime;
				if (elapsedTime > MAX_EXECUTION_TIME) {
					console.warn(`Stopping cache update due to time limit. Processed ${updatedCount} websites in ${elapsedTime}ms.`);
					break;
				}

				const batch = allWebsites.slice(i, i + BATCH_SIZE);
				const remainingTime = MAX_EXECUTION_TIME - elapsedTime;

				// Skip batch if not enough time
				if (remainingTime < INDIVIDUAL_TIMEOUT * batch.length) {
					console.warn(`Skipping batch ${i} - insufficient time remaining: ${remainingTime}ms`);
					break;
				}

				// Process batch with individual timeouts
				const batchPromises = batch.map(async (site) => {
					const websiteStartTime = Date.now();
					try {
						// Create timeout promise for individual website
						const timeoutPromise = new Promise<never>((_, reject) => {
							setTimeout(() => reject(new Error(`Website ${site.website_id} timeout after ${INDIVIDUAL_TIMEOUT}ms`)), INDIVIDUAL_TIMEOUT);
						});

						await Promise.race([updateCacheForWebsite(site.website_id), timeoutPromise]);

						const websiteDuration = Date.now() - websiteStartTime;
						console.log(`✓ Updated ${site.website_id} in ${websiteDuration}ms`);
						return { success: true, website_id: site.website_id };
					} catch (e) {
						const websiteDuration = Date.now() - websiteStartTime;
						const error = e as Error;
						if (error.message && error.message.includes('timeout')) {
							console.warn(`⏱ Timeout updating ${site.website_id} after ${websiteDuration}ms`);
							return { success: false, website_id: site.website_id, timeout: true };
						} else {
							console.error(`✗ Error updating ${site.website_id} after ${websiteDuration}ms:`, error.message);
							return { success: false, website_id: site.website_id, error };
						}
					}
				});

				// Wait for batch with overall timeout
				const batchTimeout = Math.min(remainingTime - 1000, INDIVIDUAL_TIMEOUT * batch.length + 1000);
				const batchTimeoutPromise = new Promise<never>((_, reject) => {
					setTimeout(() => reject(new Error('Batch timeout')), batchTimeout);
				});

				try {
					const batchResults = await Promise.race([Promise.allSettled(batchPromises), batchTimeoutPromise]);

					// Count results
					batchResults.forEach((result) => {
						if (result.status === 'fulfilled') {
							if (result.value.success) {
								updatedCount++;
							} else if (result.value.timeout) {
								timeoutCount++;
							} else {
								errorCount++;
							}
						} else {
							errorCount++;
						}
					});
				} catch (batchError) {
					const error = batchError as Error;
					console.error(`Batch ${i} timed out:`, error.message);
					errorCount += batch.length;
					break;
				}

				// No delay between batches to save time
			}

			const totalDuration = Date.now() - startTime;
			const message = `Cache update completed in ${totalDuration}ms: ${updatedCount} successful, ${errorCount} failed, ${timeoutCount} timeouts`;
			console.log(message);

			return new Response(message, {
				status: 200,
				headers: { 'Content-Type': 'text/plain' },
			});
		} else {
			// Update cache for a specific website_id
			await updateCacheForWebsite(website_id);
			return new Response('Cache updated', {
				status: 200,
				headers: { 'Content-Type': 'text/plain' },
			});
		}
	} catch (error) {
		console.error('Error occurred during cache update:', error);
		return new Response('Internal Server Error', {
			status: 500,
			headers: { 'Content-Type': 'text/plain' },
		});
	}
}
