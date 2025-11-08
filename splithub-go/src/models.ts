export interface Test {
    test_id: string;
    website_id: string;
    start_date?: string;
    end_date?: string;
    name: string;
    page_path: string;
    status: string;
    test_type: string;
    traffic_percentage?: number; // Percentage of traffic exposed to this test
    created_at: string;
    variants_amount: number;
    impression_limit?: number;
    is_deleted: boolean;
    full_url: string;
    spent_impressions?: number;
    description?: string;
    variants?: TestVariant[]; // List of variants associated with this test
    old_test?: number;
}

export interface TestCreate {
    website_id: string;
    start_date?: string;
    end_date?: string;
    name: string;
    page_path: string;
    status: string;
    test_type: string;
    traffic_percentage?: number;
    impression_limit?: number;
    full_url: string;
    description?: string;
    old_test?: number;
}

export interface TestUpdate {
    start_date?: string;
    end_date?: string;
    name?: string;
    page_path?: string;
    status?: string;
    test_type?: string;
    traffic_percentage?: number;
    impression_limit?: number;
    is_deleted?: boolean;
    full_url?: string;
    spent_impressions?: number;
    description?: string;
    old_test?: number;
}

export interface TestVariant {
    variant_id: string;
    test_id: string;
    name: string;
    full_url: string;
    page_path: string;
    created_at: string;
    updated_at?: string;
}

export interface VariantCreate {
    test_id: string;
    name: string;
    full_url: string;
    page_path: string;
}

export interface VariantUpdate {
    name?: string;
    full_url?: string;
    page_path?: string;
}


// models.ts
export interface Project {
    project_id?: string;
    name: string;
    user_id: string;
    description?: string;
    created_at?: string; // ISO date strings in Workers
    max_impressions?: number;
    spent_impressions?: number;
    reserved_impressions?: number;
    deleted_impressions?: number;
    is_deleted?: boolean;
}

export interface Website {
    website_id?: string;
    project_id?: string;
    domain?: string;
    created_at?: string;
    is_deleted?: boolean;
    exclude_data?: string[];
}

export interface WebsiteCreate {
    project_id: string;
    domain: string;
}

export interface ProjectAccess {
    user_id: string;
    email?: string;
    access_level: string;
    project_id: string;
}

export interface ImpressionUpdate {
    impressionLimit: number;
    action: string; // 'add' or 'subtract'
}

export interface ExclusionData {
    website_id: string;
    exclude_data: string[];
}