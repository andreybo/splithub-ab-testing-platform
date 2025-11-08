// routes/projects.ts
import { Env } from '../src/types';
import { Project, Website, WebsiteCreate, ProjectAccess, ImpressionUpdate, ExclusionData } from '../src/models';
import { DatabaseService, generateUUID, formatDateForD1, parseJSONField } from '../src/services/databaseService';

export async function handleProjectsAndWebsitesRequest(request: Request, env: Env): Promise<Response> {
    const dbService = new DatabaseService(env);
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method;

    function errorResponse(msg: string, status = 400): Response {
        return new Response(JSON.stringify({ detail: msg }), { status, headers: { 'Content-Type': 'application/json' } });
    }

    if (pathname === "/api/projects") {
        if (method === "POST") {
            const body = await request.json() as Project;
            const projectId = generateUUID();
            const now = formatDateForD1();
            const data = {
                ...body,
                project_id: projectId,
                created_at: now,
                max_impressions: body.max_impressions ?? 2000,
                is_deleted: body.is_deleted ?? false,
                spent_impressions: body.spent_impressions ?? 0,
                reserved_impressions: body.reserved_impressions ?? 0,
                deleted_impressions: body.deleted_impressions ?? 0
            };
            await dbService.write(
                'INSERT INTO projects (project_id, user_id, name, created_at, max_impressions, is_deleted, spent_impressions, reserved_impressions, deleted_impressions) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [data.project_id, data.user_id, data.name, data.created_at, data.max_impressions, data.is_deleted, data.spent_impressions, data.reserved_impressions, data.deleted_impressions]
            );
            return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
        } else if (method === "GET") {
            const project_ids = url.searchParams.get("project_ids");
            const user_id = url.searchParams.get("user_id");
            if (!project_ids && !user_id) return errorResponse("Either project_ids or user_id must be provided");
            let query = 'SELECT * FROM projects WHERE is_deleted = 0';
            const params: any[] = [];
            if (project_ids) {
                const ids = project_ids.split(',');
                query += ` AND project_id IN (${ids.map(() => '?').join(',')})`;
                params.push(...ids);
            } else if (user_id) {
                query += ' AND user_id = ?';
                params.push(user_id);
            }
            const data = await dbService.query(query, params);
            return new Response(JSON.stringify(data || []), { headers: { 'Content-Type': 'application/json' } });
        }
    }

    const projectMatch = pathname.match(/^\/api\/projects\/([^/]+)$/);
    if (projectMatch) {
        const project_id = projectMatch[1];
        if (method === "PUT") {
            const body = await request.json() as Project;
            const update_data: Partial<Project> = {};
            for (const [key, val] of Object.entries(body)) {
                if (val !== undefined) (update_data as any)[key] = val;
            }
            const updateFields = Object.keys(update_data).map(key => `${key} = ?`).join(', ');
            const values = Object.values(update_data);
            values.push(project_id);
            await dbService.write(`UPDATE projects SET ${updateFields} WHERE project_id = ?`, values);
            const data = await dbService.queryFirst('SELECT * FROM projects WHERE project_id = ?', [project_id]);
            return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
        } else if (method === "DELETE") {
            await dbService.write('UPDATE projects SET is_deleted = 1 WHERE project_id = ?', [project_id]);
            return new Response(JSON.stringify({ message: "Account deleted successfully" }), { headers: { 'Content-Type': 'application/json' } });
        }
    }

    const impressionsMatch = pathname.match(/^\/api\/projects\/([^/]+)\/impressions$/);
    if (impressionsMatch) {
        const project_id = impressionsMatch[1];
        if (method === "GET") {
            const data = await dbService.queryFirst('SELECT max_impressions, reserved_impressions, spent_impressions FROM projects WHERE project_id = ?', [project_id]);
            if (!data) return errorResponse("Failed to fetch project impressions");
            return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
        } else if (method === "PUT") {
            const body = await request.json() as ImpressionUpdate;
            const projectData = await dbService.queryFirst<{ reserved_impressions: number, spent_impressions: number, max_impressions: number }>('SELECT reserved_impressions, spent_impressions, max_impressions FROM projects WHERE project_id = ?', [project_id]);
            if (!projectData) return errorResponse("Failed to fetch project data");
            const reserved_impressions = projectData.reserved_impressions;
            const spent_impressions = projectData.spent_impressions;
            const max_impressions = projectData.max_impressions;
            let new_reserved_impressions = reserved_impressions;
            let new_spent_impressions = spent_impressions;

            if (body.action === 'add') {
                new_reserved_impressions += body.impressionLimit;
            } else if (body.action === 'subtract') {
                new_reserved_impressions = Math.max(0, reserved_impressions - body.impressionLimit);
            } else if (body.action === 'transfer') {
                new_spent_impressions += body.impressionLimit;
                new_reserved_impressions = Math.max(0, reserved_impressions - body.impressionLimit);
            }

            if (new_reserved_impressions + new_spent_impressions > max_impressions) {
                new_reserved_impressions = Math.max(0, max_impressions - new_spent_impressions);
            }

            await dbService.write(
                'UPDATE projects SET reserved_impressions = ?, spent_impressions = ? WHERE project_id = ?',
                [new_reserved_impressions, new_spent_impressions, project_id]
            );
            return new Response(JSON.stringify({ message: "Project impressions updated successfully" }), { headers: { 'Content-Type': 'application/json' } });
        }
    }

    if (pathname === "/api/websites") {
        if (method === "POST") {
            const body = await request.json() as WebsiteCreate;
            const websiteId = generateUUID();
            const now = formatDateForD1();
            const new_website = {
                website_id: websiteId,
                project_id: body.project_id,
                domain: body.domain,
                is_deleted: false,
                created_at: now
            };
            await dbService.write(
                'INSERT INTO websites (website_id, project_id, domain, is_deleted, created_at) VALUES (?, ?, ?, ?, ?)',
                [new_website.website_id, new_website.project_id, new_website.domain, new_website.is_deleted, new_website.created_at]
            );
            return new Response(JSON.stringify(new_website), { headers: { 'Content-Type': 'application/json' } });
        } else if (method === "GET") {
            const project_id = url.searchParams.get("project_id");
            const project_ids = url.searchParams.get("project_ids");

            let query = 'SELECT * FROM websites WHERE is_deleted = 0';
            const params: any[] = [];

            if (project_ids) {
                // Support multiple project IDs for optimization
                const ids = project_ids.split(',').filter(id => id.trim());
                if (ids.length > 0) {
                    query += ` AND project_id IN (${ids.map(() => '?').join(',')})`;
                    params.push(...ids);
                }
            } else if (project_id) {
                query += ' AND project_id = ?';
                params.push(project_id);
            }

            const rawData = await dbService.query<any>(query, params);
            // Parse exclude_data JSON field for each website
            const data = rawData?.map((website: any) => ({
                ...website,
                exclude_data: parseJSONField(website.exclude_data, [])
            })) || [];
            return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
        }
    }

    const websiteMatch = pathname.match(/^\/api\/websites\/([^/]+)$/);
    if (websiteMatch) {
        const website_id = websiteMatch[1];
        if (method === "GET") {
            const rawData = await dbService.queryFirst<any>('SELECT * FROM websites WHERE website_id = ? AND is_deleted = 0', [website_id]);
            if (!rawData) return errorResponse("Failed to fetch website");
            // Parse exclude_data JSON field
            const data = {
                ...rawData,
                exclude_data: parseJSONField(rawData.exclude_data, [])
            };
            return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
        } else if (method === "PUT") {
            const body = await request.json() as Website;
            const update_data: Partial<Website> = {};
            for (const [key, val] of Object.entries(body)) {
                if (val !== undefined) (update_data as any)[key] = val;
            }
            const updateFields = Object.keys(update_data).map(key => `${key} = ?`).join(', ');
            const values = Object.values(update_data);
            values.push(website_id);
            await dbService.write(`UPDATE websites SET ${updateFields} WHERE website_id = ?`, values);
            const rawData = await dbService.queryFirst<any>('SELECT * FROM websites WHERE website_id = ?', [website_id]);
            // Parse exclude_data JSON field
            const data = {
                ...rawData,
                exclude_data: parseJSONField(rawData.exclude_data, [])
            };
            return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
        } else if (method === "DELETE") {
            await dbService.write('UPDATE websites SET is_deleted = 1 WHERE website_id = ?', [website_id]);
            return new Response(JSON.stringify({ message: "Website deleted successfully" }), { headers: { 'Content-Type': 'application/json' } });
        }
    }

    const userEmailMatch = pathname.match(/^\/api\/users\/email\/([^/]+)$/);
    if (userEmailMatch && method === "GET") {
        const email = userEmailMatch[1];
        const data = await dbService.queryFirst('SELECT id FROM users WHERE email = ? AND (is_deleted = 0 OR is_deleted IS NULL)', [email]);
        if (!data) return errorResponse("User not found", 404);
        return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
    }

    if (pathname === "/api/project_access") {
        if (method === "POST") {
            const body = await request.json() as ProjectAccess;
            const data: any = { ...body };
            if (data.email) {
                const email = data.email;
                delete data.email;
                const userData = await dbService.queryFirst<{ id: string }>('SELECT id FROM users WHERE email = ? AND (is_deleted = 0 OR is_deleted IS NULL)', [email]);
                if (!userData) return errorResponse("User not found", 404);
                data.user_id = userData.id;
            }
            await dbService.write(
                'INSERT INTO project_access (user_id, project_id, access_level) VALUES (?, ?, ?)',
                [data.user_id, data.project_id, data.access_level]
            );
            return new Response(JSON.stringify({
                user_id: data.user_id,
                access_level: data.access_level,
                project_id: data.project_id
            }), { headers: { 'Content-Type': 'application/json' } });
        } else if (method === "GET") {
            const project_id = url.searchParams.get("project_id");
            const user_id = url.searchParams.get("user_id");
            if (!project_id && !user_id) return errorResponse("Either project_id or user_id must be provided");
            let query = 'SELECT pa.user_id, pa.access_level, pa.project_id, u.email FROM project_access pa JOIN users u ON pa.user_id = u.id';
            const params: any[] = [];
            if (project_id) {
                query += ' WHERE pa.project_id = ?';
                params.push(project_id);
            } else {
                query += ' WHERE pa.user_id = ?';
                params.push(user_id);
            }
            const data = await dbService.query(query, params);
            if (!data) return new Response(JSON.stringify([]), { headers: { 'Content-Type': 'application/json' } });
            return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
        } else if (method === "DELETE") {
            const project_id = url.searchParams.get("project_id");
            const user_id = url.searchParams.get("user_id");
            if (!project_id || !user_id) return errorResponse("project_id and user_id query params required");
            await dbService.write('DELETE FROM project_access WHERE project_id = ? AND user_id = ?', [project_id, user_id]);
            return new Response(JSON.stringify({ message: "Access removed successfully" }), { headers: { 'Content-Type': 'application/json' } });
        }
    }

    if (pathname === "/api/project_access/role" && method === "GET") {
        const project_id = url.searchParams.get("project_id");
        const user_id = url.searchParams.get("user_id");
        if (!project_id || !user_id) return errorResponse("project_id and user_id query params required");
        const data = await dbService.queryFirst('SELECT access_level FROM project_access WHERE project_id = ? AND user_id = ?', [project_id, user_id]);
        if (!data) return errorResponse("Failed to fetch user role");
        return new Response(JSON.stringify((data as { access_level: string }).access_level), { headers: { 'Content-Type': 'application/json' } });
    }

    if (pathname === "/api/save-exclusions" && method === "POST") {
        const body = await request.json() as ExclusionData;
        await dbService.write('UPDATE websites SET exclude_data = ? WHERE website_id = ?', [JSON.stringify(body.exclude_data), body.website_id]);
        return new Response(JSON.stringify({ status: "success" }), { headers: { 'Content-Type': 'application/json' } });
    }

    return new Response("Not Found", { status: 404 });
}