import React, { useState, useEffect } from "react";
import Input from "../ui/Input";
import Button from "../ui/Button";
import { useData } from '../../contexts/DataContext';
import { useDrawer } from '../../contexts/DrawerContext';
import toast from "react-hot-toast";

const CreateWebsite = ({ project_id, website_id, onWebsiteSaved, existingWebsiteDetails = null, isUpdateMode = false, shouldCloseDrawer = true }) => {
    const [websiteDomain, setWebsiteDomain] = useState('');
    const { createWebsite, updateWebsite, deleteWebsite } = useData();
    const { closeDrawer } = useDrawer();
    const [loading, setLoading] = useState(false);
    const isEditMode = existingWebsiteDetails !== null || isUpdateMode;

    // Pre-populate form when in edit mode
    useEffect(() => {
        if (isEditMode && existingWebsiteDetails && existingWebsiteDetails.domain) {
            setWebsiteDomain(existingWebsiteDetails.domain);
        }
    }, [existingWebsiteDetails, isEditMode]);

    const isValidDomain = (domain) => {
        // All domains are considered valid
        return true;
    };

    const handleRemoveWebsite = async () => {
        if (!website_id) return;
        if (window.confirm("Are you sure you want to delete this website? This action cannot be undone.")) {
            setLoading(true);
            try {
                await deleteWebsite(website_id);
                onWebsiteSaved(); // Refresh or update the view after deletion
                toast.success('Website deleted successfully');
                closeDrawer();
            } catch (error) {
                console.error("Error deleting website:", error);
                toast.error('Error deleting website. Please try again.');
            } finally {
                setLoading(false);
            }
        }
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!isValidDomain(websiteDomain)) {
            toast.error('Invalid domain format. Please enter a valid domain without HTTP/HTTPS or trailing slashes.');
            return;
        }

        setLoading(true);

        try {
            if (isEditMode) {
                if (!website_id) {
                    console.log("Website ID not found for editing");
                    return;
                }
                await updateWebsite({ website_id, project_id, domain: websiteDomain });
                toast.success('Website updated successfully');
                onWebsiteSaved();
                if (shouldCloseDrawer) {
                    closeDrawer();
                }
            } else {
                const newWebsite = await createWebsite({ project_id, domain: websiteDomain });
                toast.success('Website saved successfully');
                onWebsiteSaved(newWebsite);
                if (shouldCloseDrawer) {
                    closeDrawer();
                }
            }
        } catch (error) {
            console.error("Error saving website:", error);
            toast.error('Error saving website. Please try again.');
        } finally {
            setLoading(false);
            if (!isEditMode) {
                setWebsiteDomain(''); // Reset only in create mode
            }
        }
    };

    return (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
                type="text"
                label="Domain"
                placeholder="example.com"
                value={websiteDomain}
                onChange={(e) => setWebsiteDomain(e.target.value)}
                required
                disabled={isEditMode}
            />
            <p className="text-[12px] text-gray-500 mt-[-12px]">Enter domain or subdomain without HTTP/HTTPS or trailing slashes</p>
            <div className="flex justify-between gap-2">
                <Button type="submit" disabled={loading} className="bg-blue-500 border-blue-500 text-white hover:bg-blue-700">
                    {loading ? (isEditMode ? 'Saving...' : 'Creating...') : (isEditMode ? 'Save' : 'Create Website')}
                </Button>
                <Button type="button" onClick={() => closeDrawer()} disabled={loading} className="btn-secondary">
                    Cancel
                </Button>
            </div>

            {isEditMode && (
                <button onClick={handleRemoveWebsite} className="mt-6 text-sm text-red-500 border-none px-0 flex flex-row items-center gap-1">
                    <span className="material-symbols-outlined text-[18px] text-red-500">
                        delete
                    </span>
                    Delete Website
                </button>
            )}
        </form>
    );
};

export default CreateWebsite;
