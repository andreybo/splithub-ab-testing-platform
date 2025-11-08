import React, { useState, useEffect } from "react";
import Input from "../ui/Input";
import TextArea from "../ui/TextArea";
import Button from "../ui/Button";
import Select from "../ui/Select";
import { useWebsite } from '../../contexts/WebsiteContext';
import { useDrawer } from '../../contexts/DrawerContext';
import CreateWebsite from './CreateWebsite';
import toast from "react-hot-toast";

const CreateEditTest = ({ website_id, onTestSaved, existingTestDetails = null, domain, test_id, full_url, websites = [], project_id }) => {
    const [testName, setTestName] = useState('');
    const [description, setDescription] = useState(''); // Add state for description
    const { createTest, updateTest, loading, deleteTest } = useWebsite();
    const { closeDrawer } = useDrawer();
    const isEditMode = existingTestDetails !== null;
    const [testType, setTestType] = useState('split'); // Ensure testType has a default value
    const [originalUrl, setOriginalUrl] = useState(full_url || '');

    // Website selection states
    const [selectedWebsiteId, setSelectedWebsiteId] = useState(website_id || '');
    const [selectedDomain, setSelectedDomain] = useState(domain || '');
    const [showCreateWebsite, setShowCreateWebsite] = useState(false);
    const [showWebsiteSelector, setShowWebsiteSelector] = useState(!website_id && !isEditMode);

    const defaultTests = [
        { label: "Split Test", value: "split" },
    ];

    useEffect(() => {
        if (isEditMode) {
            setTestName(existingTestDetails?.name || '');
            setOriginalUrl(existingTestDetails?.full_url || '');
            setTestType(existingTestDetails?.test_type || 'split');
            setDescription(existingTestDetails?.description || ''); // Populate description in edit mode
        }
    }, [existingTestDetails, isEditMode]);

    // Handle website selection
    const handleWebsiteSelect = (websiteId) => {
        const website = websites.find(w => w.website_id === websiteId);
        if (website) {
            setSelectedWebsiteId(websiteId);
            setSelectedDomain(website.domain);
            setShowWebsiteSelector(false);
        }
    };

    // Handle new website creation
    const handleWebsiteCreated = (newWebsite) => {
        if (newWebsite) {
            setSelectedWebsiteId(newWebsite.website_id);
            setSelectedDomain(newWebsite.domain);
        }
        setShowCreateWebsite(false);
        setShowWebsiteSelector(false);
        // Call onTestSaved to refresh the parent component's websites list
        if (onTestSaved) {
            onTestSaved();
        }
    };

    const validateAndFormatUrl = (url) => {
        try {
            let fullUrl;
            const currentDomain = selectedDomain || domain;
            if (url.startsWith("http")) {
                fullUrl = new URL(url);
            } else if (url.startsWith(currentDomain)) {
                fullUrl = new URL(`https://${url}`);
            } else if (url.startsWith("/")) {
                fullUrl = new URL(`https://${currentDomain}${url}`);
            } else {
                fullUrl = new URL(`https://${currentDomain}/${url}`);
            }

            // Always valid
            const pagePath = fullUrl.pathname + fullUrl.search;
            return { fullUrl: fullUrl.toString(), pagePath };
        } catch (error) {
            // Return defaults if URL parsing fails
            return { fullUrl: url, pagePath: url };
        }
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (isEditMode) {
            try {
                await updateTest(existingTestDetails.test_id, { name: testName, description: description }); // Include description
                onTestSaved();
                toast.success('Test updated successfully');
                closeDrawer();
            } catch (error) {
                console.error("Error saving test:", error);
                toast.error('Error saving test. Please try again.');
            }
        } else {
            const result = validateAndFormatUrl(originalUrl);
            if (!result) return;

            try {
                const testData = {
                    name: testName,
                    page_path: result.pagePath,
                    website_id: selectedWebsiteId || website_id,
                    test_type: testType,
                    variants_amount: 1,
                    status: 'inactive',
                    full_url: result.fullUrl,
                    description: description
                };

                await createTest(testData);
                onTestSaved();
                toast.success('Test created successfully');
                closeDrawer();
            } catch (error) {
                console.error("Error saving test:", error);
                toast.error('Error saving test. Please try again.');
            }
        }
    };

    const validateInputs = () => {
        // No validation, everything is valid
        return true;
    };

    const handleSubmitWithValidation = (event) => {
        event.preventDefault();

        if (validateInputs()) {
            handleSubmit(event);
        }
    };

    const handleDeleteTest = async () => {
        // Check test status
        if (existingTestDetails?.status && existingTestDetails.status !== 'inactive') {
            toast.error('Only inactive tests can be deleted');
            return;
        }

        if (window.confirm("Are you sure you want to delete this test? This action cannot be undone.")) {
            try {
                await deleteTest(existingTestDetails.test_id); // Use existingTestDetails.test_id
                onTestSaved(); // Refresh or update the view after deletion
                toast.success('Test deleted successfully');
                closeDrawer();
            } catch (error) {
                console.error("Error deleting test:", error);
                toast.error('Error deleting test. Please try again.');
            }
        }
    };

    // Show create website form FIRST (highest priority)
    if (showCreateWebsite) {
        return (
            <div className="flex flex-col gap-4">
                <div className="flex items-center gap-2 mb-4">
                    <button
                        type="button"
                        onClick={() => setShowCreateWebsite(false)}
                        className="text-gray-500 hover:text-gray-700"
                    >
                        <span className="material-symbols-outlined text-[20px]">
                            arrow_back
                        </span>
                    </button>
                    <h3 className="text-lg font-semibold">Create New Website</h3>
                </div>

                <CreateWebsite
                    onWebsiteSaved={handleWebsiteCreated}
                    project_id={project_id}
                    shouldCloseDrawer={false}
                />
            </div>
        );
    }

    // Show website selector if needed
    if (showWebsiteSelector && !isEditMode) {
        return (
            <div className="flex flex-col gap-4">
                <h3 className="text-lg font-semibold">Select Website</h3>
                <p className="text-sm text-gray-600">Choose a website for your test or create a new one.</p>

                {websites.length > 0 && (
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">Existing Websites:</label>
                        <div className="space-y-2">
                            {websites.map((website) => (
                                <div
                                    key={website.website_id}
                                    onClick={() => handleWebsiteSelect(website.website_id)}
                                    className="flex items-center justify-between p-3 border border-blue-500 rounded-lg hover:bg-blue-500 hover:text-white text-blue-500 cursor-pointer"
                                >
                                    <div className="flex items-center gap-2">
                                        <span className="material-symbols-outlined text-[20px]">
                                            devices
                                        </span>
                                        <span className="font-medium">{website.domain}</span>
                                    </div>
                                    <span className="material-symbols-outlined text-gray-400 text-[20px]">
                                        chevron_right
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="flex items-center gap-2">
                    <hr className="flex-1" />
                    <span className="text-sm text-gray-500">or</span>
                    <hr className="flex-1" />
                </div>

                <button
                    type="button"
                    onClick={() => setShowCreateWebsite(true)}
                    className="bg-green-50 border border-green-500 text-green-600 hover:bg-green-500 hover:text-white transition-colors duration-200 py-3 px-4 rounded-lg w-full font-medium flex items-center justify-center gap-2 cursor-pointer"
                >
                    <span className="material-symbols-outlined text-[20px]">
                        add
                    </span>
                    Add New Website
                </button>

                <Button
                    type="button"
                    onClick={() => closeDrawer()}
                    className="btn-secondary"
                >
                    Cancel
                </Button>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmitWithValidation} className="flex flex-col gap-4">
            {/* Show selected website info when website was selected */}
            {selectedDomain && !isEditMode && (
                <div className="flex items-center justify-between p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-blue-500 text-[20px]">
                            devices
                        </span>
                        <span className="font-medium text-blue-700">{selectedDomain}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowWebsiteSelector(true)}
                        className="text-blue-500 hover:text-blue-700 text-sm"
                    >
                        Change
                    </button>
                </div>
            )}

            <div>
                <Input
                    label="Name*"
                    name="testName"
                    type="text"
                    placeholder="Test Name"
                    value={testName}
                    onChange={(e) => setTestName(e.target.value)}
                    required
                />
            </div>
            <div>
                <Input
                    type="text"
                    name="originalUrl"
                    label="Page URL*"
                    value={originalUrl}
                    onChange={(e) => setOriginalUrl(e.target.value)}
                    required={!isEditMode}
                    disabled={isEditMode}
                />
                <small className="text-gray-500">The page URL to trigger AB test</small>
            </div>
            <div>
                <TextArea
                    label="Notes (Optional)" // Label for the description input
                    name="description"
                    type="text"
                    placeholder="Test Description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                />
            </div>
            {!isEditMode ? (
                <div className="mb-4 hidden">
                    <label className="mb-1 block">Test Type:</label>
                    <Select value={testType} onChange={(e) => setTestType(e.target.value)} options={defaultTests} />
                    <small className="text-gray-500">Visual editor coming soon</small>
                </div>
            ) : (
                <div className="mb-4 hidden">
                    <Input label="Test Type" name="testtype" value={testType} type="text" disabled />
                    <small className="text-gray-500">Visual editor coming soon</small>
                </div>
            )}
            <div className="flex justify-between gap-2">
                <Button type="submit" disabled={loading} className="bg-blue-500 border-blue-500 text-white hover:bg-blue-700">
                    {loading ? (isEditMode ? 'Saving...' : 'Creating...') : (isEditMode ? 'Save' : 'Create Test')}
                </Button>
                <Button type="button" onClick={() => closeDrawer()} disabled={loading} className="btn-secondary">
                    Close
                </Button>
            </div>

            {isEditMode && (
                <button
                    onClick={handleDeleteTest}
                    disabled={existingTestDetails?.status !== 'inactive'}
                    className={`text-sm border-none mt-6 px-0 flex flex-row items-center gap-1 ${existingTestDetails?.status !== 'inactive'
                            ? 'text-gray-400 cursor-not-allowed'
                            : 'text-red-500 hover:text-red-700'
                        }`}
                >
                    <span className={`material-symbols-outlined text-[18px] ${existingTestDetails?.status !== 'inactive' ? 'text-gray-400' : 'text-red-500'
                        }`}>
                        delete
                    </span>
                    Delete Test {existingTestDetails?.status !== 'inactive' ? '(Only for inactive tests)' : ''}
                </button>
            )}
        </form>
    );
};

export default CreateEditTest;
