// routes/aiAnalyze.ts

import { Env, TestData, VariantStatistics, AiResponse } from '../src/types';
import { DatabaseService } from '../src/services/databaseService';

export async function handleAiAnalyze(request: Request, env: Env): Promise<Response> {
    // Check request method
    if (request.method !== 'POST') {
        return new Response("Method Not Allowed", { status: 405 });
    }

    try {
        // Parse request body
        const testData: TestData = await request.json();

        console.log(`Processing AI analysis for test data: ${JSON.stringify(testData)}`);

        // Initialize D1 client
        const dbService = new DatabaseService(env);

        // Function to fetch and summarize content
        const fetchAndSummarizeContent = async (variant: VariantStatistics): Promise<void> => {
            if (variant.full_url) {
                const content = await fetchPageContent(variant.full_url);
                if (content) {
                    const summary = await summarizeContentWithLlama(content, env);
                    variant.content = summary;
                }
            }
        };

        // Process each variant
        await Promise.all(testData.variant_statistics.map(fetchAndSummarizeContent));

        console.log("Processed Test Data with Summarized Content:", JSON.stringify(testData, null, 2));

        // Prepare detailed prompt for AI Gateway
        const detailedPrompt = generateDetailedPrompt(testData);

        // Call AI Gateway to get analysis
        const aiResponse = await callAiGateway(detailedPrompt, env);

        const analysisResult = aiResponse || "No analysis result.";

        console.log(`AI Analysis Result: ${analysisResult}`);

        // Update data in D1
        const testId = testData.test_id; // Make sure test_id is present in TestData

        if (!testId) {
            throw new Error("Test ID is missing.");
        }

        await dbService.write(
            'UPDATE tests SET ai_results = ? WHERE test_id = ?',
            [analysisResult, testId]
        );

        console.log(`AI Analysis results updated successfully for test_id: ${testId}`);

        // Return result
        return new Response(JSON.stringify({ message: "AI analysis completed successfully.", analysis: analysisResult }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });

    } catch (err: any) {
        console.error("Error in AI Analyze Route:", err);
        return new Response(JSON.stringify({ error: err.message || "Internal Server Error" }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }
}

// Function to fetch page content
async function fetchPageContent(url: string): Promise<string | null> {
    try {
        const response = await fetch(url);
        if (response.ok) {
            const html = await response.text();
            const text = extractTextFromHtml(html);
            return cleanContent(text);
        } else {
            console.error(`Failed to fetch page content from ${url}: ${response.status}`);
            return null;
        }
    } catch (error) {
        console.error(`Exception while fetching page content from ${url}:`, error);
        return null;
    }
}

// Function to extract text from HTML
function extractTextFromHtml(html: string): string {
    // Use DOMParser to process HTML
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    // Remove scripts and styles
    doc.querySelectorAll("script, style").forEach((el: Element) => el.remove());
    return doc.body.textContent || "";
}

// Function to clean content
function cleanContent(content: string): string {
    return content.replace(/\s+/g, ' ').trim();
}

// Function to summarize content using Llama via AI Gateway
async function summarizeContentWithLlama(content: string, env: Env, max_length: number = 2000): Promise<string> {
    try {
        const prompt = `Summarize the following content in a concise manner, not exceeding ${max_length} characters:\n\n${content}`;

        const response = await fetch(`https://gateway.ai.cloudflare.com/v1/${env.ACCOUNT_ID}/${env.GATEWAY_ID}/openai/chat/completions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${env.OPENAI_API_KEY}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: "llama-7b",
                messages: [
                    { role: "system", content: "You are a concise and clear summarizer." },
                    { role: "user", content: prompt }
                ],
                max_tokens: 500,
                temperature: 0.7,
            }),
        });

        if (!response.ok) {
            console.error('AI Gateway Error:', await response.text());
            return content.substring(0, max_length);
        }

        const aiData: AiResponse = await response.json();

        if (aiData.choices && aiData.choices.length > 0) {
            return aiData.choices[0].message?.content.trim() || content.substring(0, max_length);
        } else {
            return content.substring(0, max_length);
        }

    } catch (error) {
        console.error("Exception while summarizing content with Llama:", error);
        return content.substring(0, max_length);
    }
}

// Function to generate detailed prompt for AI Gateway
function generateDetailedPrompt(testData: TestData): string {
    return `\nAnalyze the following webpage variants and provide detailed insights in the following areas. Format all section titles in bold and use markdown for structuring the content. Do not mention the inability to access webpages, and focus on the data provided:\n\n**Content Analysis:**\n1. Evaluate the content on each page variant. Identify strengths and weaknesses.\n2. Suggest specific improvements or additions that could enhance user engagement and clarity.\n3. Highlight any content that might be confusing or redundant.\n\n**CTA Variants:**\n4. Provide different Call to Action (CTA) variants that could potentially increase conversion rates. Explain the rationale behind each suggested CTA.\n\n**Headline Variants:**\n5. Suggest alternative headlines that could attract more attention and drive higher engagement. Provide reasoning for each suggested headline.\n\n**Content Comparison:**\n6. Compare the content of the provided variants. Highlight key differences and suggest which elements work best and why.\n\n**User Engagement Improvements:**\n7. Recommend ways to improve user engagement based on the provided content, such as increasing the average scroll depth or time spent on the page.\n\n**Browser and Device Compatibility:**\n8. Ensure the website is functional and well-displayed across all popular browsers and devices. Highlight any issues found and suggest improvements.\n\n**Additional Insights:**\n9. Provide any other insights or recommendations that could help optimize the webpage variants for better performance.\n\nURLs and Data Summary:\n${JSON.stringify(testData, null, 2)}\n`;
}

// Function to call AI Gateway
async function callAiGateway(prompt: string, env: Env): Promise<string | null> {
    try {
        const response = await fetch(`https://gateway.ai.cloudflare.com/v1/${env.ACCOUNT_ID}/${env.GATEWAY_ID}/openai/chat/completions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${env.OPENAI_API_KEY}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: "llama-7b",
                messages: [
                    { role: "system", content: "You are a web optimization expert specializing in A/B testing for webpages." },
                    { role: "user", content: prompt }
                ],
                max_tokens: 1500,
                temperature: 0.7,
            }),
        });

        if (!response.ok) {
            console.error('AI Gateway Error:', await response.text());
            return null;
        }

        const aiData: AiResponse = await response.json();

        if (aiData.choices && aiData.choices.length > 0) {
            return aiData.choices[0].message?.content.trim() || null;
        } else {
            return null;
        }

    } catch (error) {
        console.error("Exception while calling AI Gateway:", error);
        return null;
    }
}