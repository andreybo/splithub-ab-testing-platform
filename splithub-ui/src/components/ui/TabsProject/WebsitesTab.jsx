import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Button from '../Button';
import CreateWebsite from '../../forms/CreateWebsite';
import Card from '../Card';
import { getFavicon } from '../../../utils/getFavicon';
import { useDrawer } from '../../../contexts/DrawerContext';

const WebsitesTab = ({ project, handleAccountUpdated, role, onSelectWebsite }) => {
  const { openDrawer } = useDrawer();
  const navigate = useNavigate();
  const location = useLocation();
  const [sortType, setSortType] = useState('domain_ascending');

  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const websiteId = queryParams.get('website');
    if (websiteId && onSelectWebsite) {
      const website = project.websites.find((site) => site.website_id === websiteId);
      if (website) {
        onSelectWebsite(website);
      }
    }
  }, [location.search, project.websites, onSelectWebsite]);

  const handleAddWebsite = () => {
    openDrawer({
      title: 'Add New Website',
      children: <CreateWebsite project_id={project.project_id} onWebsiteSaved={handleAccountUpdated} />,
    });
  };

  const handleSortChange = (event) => {
    setSortType(event.target.value);
  };

  const sortWebsites = (websites) => {
    switch (sortType) {
      case 'domain_ascending':
        return websites.slice().sort((a, b) => a.domain.localeCompare(b.domain));
      case 'domain_descending':
        return websites.slice().sort((a, b) => b.domain.localeCompare(a.domain));
      default:
        return websites;
    }
  };

  const handleEditWebsite = (website) => {
    openDrawer({
      title: 'Edit Website',
      children: (
        <CreateWebsite
          project_id={project.project_id}
          website_id={website.website_id}
          existingWebsiteDetails={website}
          isUpdateMode={true}
          onWebsiteSaved={handleAccountUpdated}
        />
      )
    });
  };

  return (
    <Card>
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center justify-between w-full">
          <div className="flex flex-row gap-2 items-center mb-2">
            <h3 className="font-xl text-gray-700 font-bold">Websites</h3>
          </div>
          <div>
            <label htmlFor="sortWebsites" className="mr-2 text-sm font-medium text-gray-700">
              Sort by:
            </label>
            <select
              id="sortWebsites"
              onChange={handleSortChange}
              value={sortType}
              className="bg-white appearance-none border-[1px] bg-transparent text-gray-900 py-1 px-2 rounded text-sm border-gray-400"
            >
              <option value="domain_ascending">Domain A-Z</option>
              <option value="domain_descending">Domain Z-A</option>
            </select>
          </div>
        </div>
      </div>
      {project.websites && project.websites.length > 0 ? (
        <div className="flex flex-col gap-0 w-full">
          {sortWebsites(project.websites).map((website) => (
            <div key={website.website_id} className="relative group">
              <div className="flex justify-between items-center border border-gray-200 hover:border-gray-300 py-3 px-3 hover:bg-gray-50 rounded-lg mb-2 transition-all duration-200">
                <div className="flex items-center gap-2">
                  <img
                    src={getFavicon(website.domain)}
                    alt="favicon"
                    className="w-5 h-5"
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = '/path-to-your-default-icon';
                    }}
                  />
                  <span className="text-l font-semibold">{website.domain}</span>
                </div>

                {role === 'admin' && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEditWebsite(website);
                      }}
                      className="text-blue-500 hover:text-blue-700 p-1 rounded"
                      title="Edit website"
                    >
                      <span className="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Add Website Button */}
          {role === 'admin' && (
            <div className="mt-4">
              <Button
                onClick={handleAddWebsite}
                className="text-sm bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white py-2 px-4 rounded-lg w-full font-medium"
              >
                + Add Website
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-8">
          <div className="text-gray-500 mb-4">No websites found for this project</div>
          {role === 'admin' && (
            <Button
              onClick={handleAddWebsite}
              className="text-sm bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white py-2 px-4 rounded-lg font-medium"
            >
              + Add Your First Website
            </Button>
          )}
        </div>
      )}
    </Card>
  );
};

export default WebsitesTab;
