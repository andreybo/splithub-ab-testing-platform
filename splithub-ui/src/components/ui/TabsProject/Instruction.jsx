import React, { useState, useEffect } from 'react';
import Card from '../Card';
import { Light as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vs2015 } from 'react-syntax-highlighter/dist/esm/styles/hljs';
import { useData } from '../../../contexts/DataContext';
import toast from 'react-hot-toast';
import { IoInformationCircleSharp } from "react-icons/io5";

const Instruction = ({ websites = [], website_id }) => {
  const { saveExclusions } = useData();
  const [selectedWebsite, setSelectedWebsite] = useState(website_id || (websites.length > 0 ? websites[0].website_id : ''));
  const [copySuccess, setCopySuccess] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [excludeData, setExcludeData] = useState({
    location: false,
    os: false,
    device: false,
    browser: false,
    language: false,
    utm_source: false,
    utm_medium: false,
    utm_term: false,
    utm_campaign: false,
    utm_content: false
  });
  const [isAccordionOpen, setIsAccordionOpen] = useState(false);

  useEffect(() => {
    if (selectedWebsite) {
      const website = websites.find(w => w.website_id === selectedWebsite);

      // Reset all exclude data first
      setExcludeData({
        location: false,
        os: false,
        device: false,
        browser: false,
        language: false,
        utm_source: false,
        utm_medium: false,
        utm_term: false,
        utm_campaign: false,
        utm_content: false
      });

      if (website && website.exclude_data) {
        // Parse exclude_data if it's a JSON string, or use it directly if it's already an array
        let exclusions;
        try {
          exclusions = typeof website.exclude_data === 'string'
            ? JSON.parse(website.exclude_data)
            : website.exclude_data;
        } catch (e) {
          console.error('Failed to parse exclude_data:', e);
          exclusions = [];
        }

        // Ensure exclusions is an array before calling forEach
        if (Array.isArray(exclusions)) {
          setExcludeData(prevState => {
            const newState = { ...prevState };
            exclusions.forEach(exclusion => {
              newState[exclusion] = true;
            });
            return newState;
          });
        }
      }
    }
  }, [selectedWebsite, websites]);

  const handleExcludeChange = (e) => {
    const { name, checked } = e.target;
    setExcludeData((prevState) => ({
      ...prevState,
      [name]: checked
    }));
  };

  const getExcludeList = () => {
    return Object.keys(excludeData).filter((key) => excludeData[key]);
  };

  const integrationScript = `<!-- SplitHub -->
<script>
    window.SplithubConfig = window.SplithubConfig || {};
    window.SplithubConfig.version = '${selectedWebsite}';
    // IMPORTANT: Don't change the following line - it initializes SplitHub correctly
    window.SplithubConfig.CLICK = "checkout"; // Optional: customize this to track specific links (e.g., "checkout", "signup", etc.)
</script>
<script async src="https://files.splithub.io/sh-full.min.js" id="splithub"></script>
<!-- End SplitHub -->`;

  const conversionScript = `<!-- SplitHub Conversion -->
<script type="text/javascript">
    splithub.conversion({
        website_id: '${selectedWebsite}'
    });
</script>
<!-- End SplitHub Conversion -->`;

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopySuccess('Copied!');
      toast.success('Copied to clipboard');
      setTimeout(() => setCopySuccess(''), 2500);
    }, () => {
      setCopySuccess('Failed to copy');
      toast.error('Failed to copy to clipboard');
    });
  };

  const handleWebsiteChange = (event) => {
    setSelectedWebsite(event.target.value);
  };

  const handleSaveExclusions = () => {
    saveExclusions({ website_id: selectedWebsite, exclude_data: getExcludeList() }, {
      onSuccess: () => {
        setSaveSuccess('Exclusions saved successfully!');
        setTimeout(() => setSaveSuccess(''), 2500);
      },
      onError: () => {
        setSaveSuccess('Failed to save exclusions');
        setTimeout(() => setSaveSuccess(''), 2500);
      }
    });
  };

  const toggleAccordion = () => {
    setIsAccordionOpen(!isAccordionOpen);
  };

  return (
    <Card title="Instruction" cardClass="mb-6">
      <div style={{ whiteSpace: "pre-wrap" }} className='text-sm flex flex-col items-start justify-start'>
        {websites.length > 0 ? (
          <>
            <div className='-mt-2 mb-8 w-full'>
              <a href='https://docs.splithub.io/integration/' target='_blank' rel='noreferrer' className='text-blue-500 w-full flex flex-row justify-start items-center'>
                <IoInformationCircleSharp size={18} /> How to Integrate
              </a>
            </div>
            {!website_id && (
              <>
                <h2 className='text-lg font-semibold mb-2'>Select Website</h2>
                <select
                  value={selectedWebsite}
                  onChange={handleWebsiteChange}
                  className="bg-white appearance-none border-[1px] bg-transparent text-gray-900 py-2 px-2 rounded text-sm w-full border-gray-400"
                >
                  {websites.map((website) => (
                    <option key={website.website_id} value={website.website_id}>
                      {website.domain}
                    </option>
                  ))}
                </select>

                <div className='block h-[1px] w-full bg-gray-200 mt-6 mb-6'></div>
              </>
            )}

            <h2 className='text-lg font-semibold'>Integration script</h2>
            <p className='mb-4'>
              Copy the following script and add it to the <code>&lt;head&gt;</code> of your HTML:
            </p>
            <button
              onClick={toggleAccordion}
              className="bg-gray-500 mb-4 cursor-pointer text-white border hover:bg-gray-600 font-normal rounded-lg text-sm px-8 py-2.5 text-center flex justify-center items-center gap-1 w-full"
            >
              {isAccordionOpen ? 'Hide Data Exclusion' : 'Show Data Exclusion'}
            </button>
            {isAccordionOpen && (
              <div className="w-full mb-4">
                <h2 className='text-lg font-semibold'>Data Exclusion</h2>
                <p className='mb-4'>
                  Select the data you want to exclude from being sent:
                </p>
                <form className="mb-4">
                  {Object.keys(excludeData).map((key) => (
                    <div key={key} className="flex items-center mb-2">
                      <input
                        id={key}
                        name={key}
                        type="checkbox"
                        checked={excludeData[key]}
                        onChange={handleExcludeChange}
                        className="mr-2"
                      />
                      <label htmlFor={key} className="text-sm">
                        {key.replace('_', ' ').toUpperCase()}
                      </label>
                    </div>
                  ))}
                </form>
                <button onClick={handleSaveExclusions} className="bg-green-500 mt-4 text-white border hover:bg-green-600 font-normal rounded-lg text-sm px-8 py-2.5 text-center flex justify-center items-center gap-1">
                  <span className="material-symbols-outlined text-[18px]">
                    save
                  </span>
                  Save
                </button>
                {saveSuccess && <span style={{ color: 'green', marginTop: '8px' }}>{saveSuccess}</span>}
              </div>
            )}
            <div className='relative w-full'>
              <SyntaxHighlighter
                lineProps={{ style: { wordBreak: 'break-all', whiteSpace: 'pre-wrap' } }}
                wrapLines={true}
                language="jsx"
                style={vs2015}
              >
                {integrationScript}
              </SyntaxHighlighter>
              <button onClick={() => copyToClipboard(integrationScript)} className="bg-gray-500 p-0 border-0 outline-none flex justify-center items-center w-[32px] h-[32px] rounded-lg m-0 absolute top-2 right-2 z-10 opacity-50 hover:opacity-95">
                <span className="material-symbols-outlined text-[18px] text-white">
                  copy_all
                </span>
              </button>
            </div>
            <button onClick={() => copyToClipboard(integrationScript)} className="bg-blue-500 mt-4 text-white border hover:bg-blue-600 font-normal rounded-lg text-sm px-8 py-2.5 text-center flex justify-center items-center gap-1">
              <span className="material-symbols-outlined text-[18px]">
                copy_all
              </span>
              Copy
            </button>

            <div className='block h-[1px] w-full bg-gray-200 mt-6 mb-6'></div>

            <h2 className='text-lg font-semibold'>Trigger event</h2>
            <p className='mb-4'>
              Copy the following conversion tracking script and add it to your pages where conversions occur:
            </p>
            <div className='relative w-full'>
              <SyntaxHighlighter
                lineProps={{ style: { wordBreak: 'break-all', whiteSpace: 'pre-wrap' } }}
                wrapLines={true}
                language="jsx"
                style={vs2015}
              >
                {conversionScript}
              </SyntaxHighlighter>
              <button onClick={() => copyToClipboard(conversionScript)} className="bg-gray-500 p-0 border-0 outline-none flex justify-center items-center w-[32px] h-[32px] rounded-lg m-0 absolute top-2 right-2 z-10 opacity-50 hover:opacity-95">
                <span className="material-symbols-outlined text-[18px] text-white">
                  copy_all
                </span>
              </button>
            </div>
            <button onClick={() => copyToClipboard(conversionScript)} className="bg-blue-500 mt-4 text-white border hover:bg-blue-600 font-normal rounded-lg text-sm px-8 py-2.5 text-center flex justify-center items-center gap-1">
              <span className="material-symbols-outlined text-[18px]">
                copy_all
              </span>
              Copy
            </button>

            {/* New section for Direct Link Registration */}
            <div className='mt-8 mb-0 w-full'>
              <h2 className='text-lg font-semibold'>Direct Link Registration</h2>
              <p className='mb-4'>
                Under each variant you can find a "<b>Direct link:</b>" for direct registration of an impression.
                This link can be used, for example, in Google or Facebook ads to leverage their algorithms for A/B split testing and to register the impression in the Splithub dashboard.
                The link contains a unique <b>sh_id</b> for each variant.
              </p>
            </div>

            {/* New section for Test Creation Config */}
            <div className='mt-4 mb-0 w-full'>
              <h2 className='text-lg font-semibold'>Test Creation Configuration</h2>
              <p className='mb-2'>
                You can find a block with the configuration on the test creation form. This configuration can be used with our JavaScript or npm libraries to run split functions in your app, helping to boost response for redirects.
              </p>
              <a href='https://splithub.io/builder' target='_blank' rel='noreferrer' className='text-blue-500 w-full flex flex-row justify-start items-center'>
                Read More
              </a>
            </div>

            {copySuccess && <span style={{ color: 'green', marginTop: '8px' }}>{copySuccess}</span>}
          </>
        ) : (
          <p>You don't have any websites</p>
        )}
      </div>
    </Card>
  );
};

export default Instruction;
