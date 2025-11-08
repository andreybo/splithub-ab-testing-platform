import React, { useState } from 'react';
import Button from './Button';
import { useDrawer } from '../../contexts/DrawerContext';
import CreateEditTest from '../forms/CreateEditTest';
import { Light as SyntaxHighlighter } from 'react-syntax-highlighter';
import { docco } from 'react-syntax-highlighter/dist/esm/styles/hljs';
import { NavLink } from 'react-router-dom';
import StatusTag from './StatusTag';
import toast from 'react-hot-toast';
import Badge from './Badge';

const TestCard = ({ test_id, role, title, testType, status, impressionLimit, spentImpressions, startDate, endDate, pagePath, fullUrl, onTestUpdated, domain, website_id, description }) => {
  const { openDrawer } = useDrawer();

  const handleEditTest = () => {
    openDrawer({
      title: "Edit Test",
      children: (
        <CreateEditTest
          existingTestDetails={{
            test_id,
            name: title,
            status,
            impression_limit: impressionLimit,
            spent_impressions: spentImpressions,
            end_date: endDate,
            page_path: pagePath,
            full_url: fullUrl,
            test_type: testType,
            description: description
          }}
          onTestSaved={onTestUpdated}
          website_id={website_id}
          domain={domain}
        />
      )
    });
  };
  // Debug URL
  const testUrl = "/websites/" + website_id + "/test/" + test_id;

  return (
    <div className='grid grid-cols-[1fr_42px] gap-2 items-center'>
      <NavLink to={testUrl}>
        <div className={`block bg-white rounded-lg border-[1px] p-4 hover:bg-gray-50 overflow-hidden ${status === "active" ? "border-green-500" :
          (status === "pausing" || status === "in progress") ? "border-yellow-400" :
            "border-gray-300"
          }`}>
          <div className='flex flex-row justify-between items-center gap-2'>
            <div className="flex flex-col">
              <div className='flex flex-row justify-between gap-2'>
                <div className='flex flex-row justify-between gap-1'>
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-row gap-2 items-center">
                      {status === "active" && (<span className='w-[8px] h-[8px] block rounded-lg bg-green-500'></span>)}
                      {status === "inactive" && (<span className='w-[8px] h-[8px] block rounded-lg bg-gray-500'></span>)}
                      {status === "paused" && (<span className='w-[8px] h-[8px] block rounded-lg bg-red-500'></span>)}
                      {status === "in progress" && (<span className='w-[8px] h-[8px] block rounded-lg bg-blue-500'></span>)}
                      <h3 className='text-gray-900 font-light'>
                        {title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 text-sm text-gray-500">
                      <span className="material-symbols-outlined text-[16px] text-gray-400">
                        devices
                      </span>
                      <span>{domain}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex flex-row gap-2 mt-1 items-center flex-wrap">
                <Badge type='default'>Start: {startDate || '-'}</Badge>
                <Badge type='default'>End: {endDate || '-'}</Badge>
                <div className={`px-2 py-1 rounded text-xs font-medium ${status === "active" ? "bg-green-100 text-green-700" :
                    status === "inactive" ? "bg-gray-100 text-gray-700" :
                      status === "paused" ? "bg-red-100 text-red-700" :
                        (status === "pausing" || status === "in progress") ? "bg-yellow-100 text-yellow-700" :
                          "bg-gray-100 text-gray-700"
                  }`}>
                  {status}
                </div>
                <Badge type='default'>
                  <div className='flex flex-row gap-1 items-center'>
                    <span className="material-symbols-outlined text-[16px] text-blue-800">visibility</span>
                    {spentImpressions !== null && spentImpressions !== undefined ? spentImpressions + " / " + (impressionLimit > 0 ? impressionLimit : "-") : "-"}
                  </div>
                </Badge>
              </div>

              {description && (<p className='text-gray-500 text-sm mt-2 flex items-center w-full gap-1'>
                <span className="material-symbols-outlined text-[16px] text-gray-500">info</span>
                <span>{description}</span>
              </p>)}
            </div>

            <span className="material-symbols-outlined text-[18px] text-gray-500">
              chevron_right
            </span>
          </div>
        </div>
      </NavLink>
      <button onClick={handleEditTest} className='w-[42px] h-[42px] text-sm flex-nowrap text-nowrap bg-gray-white hover:bg-gray-200 text-gray-700 py-2 px-4 rounded-lg  font-medium text-center flex items-center justify-center flex-row gap-2'>
        <span className="material-symbols-outlined text-[18px] text-blue-500 group-hover:text-white">
          edit
        </span>
      </button>
    </div>
  );
};

export default TestCard;
