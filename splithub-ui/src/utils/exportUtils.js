import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

const jsonToCSV = (objArray) => {
  if (!objArray || objArray.length === 0) {
    return '';
  }
  const array = typeof objArray !== 'object' ? JSON.parse(objArray) : objArray;
  if (!array || !Array.isArray(array) || !array[0]) {
    return '';
  }
  const header = Object.keys(array[0]);
  const csvRows = array.map(row => header.map(field => JSON.stringify(row[field] !== undefined ? row[field] : '', replacer)).join(','));
  csvRows.unshift(header.join(','));
  return csvRows.join('\r\n');

  function replacer(key, value) {
    return value === null ? '' : value;
  }
};

const downloadCSV = (csv, filename) => {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  if (navigator.msSaveBlob) {
    navigator.msSaveBlob(blob, filename);
  } else {
    const link = document.createElement("a");
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }
};

const handleExportReport = (aggregatedData, format) => {
  if (!aggregatedData) return;

  const globalStats = [{
    impressions: aggregatedData.global_statistics?.impressions || 0,
    conversions: aggregatedData.global_statistics?.conversions || 0,
    avg_max_scroll_depth: aggregatedData.global_statistics?.avg_max_scroll_depth || 0,
    avg_time_on_page: aggregatedData.global_statistics?.avg_time_on_page || 0
  }];

  const testDetails = [{
    start_date: aggregatedData.global_statistics?.test_details?.start_date || '',
    end_date: aggregatedData.global_statistics?.test_details?.end_date || '',
    name: aggregatedData.global_statistics?.test_details?.name || '',
    page_path: aggregatedData.global_statistics?.test_details?.page_path || '',
    traffic_percentage: aggregatedData.global_statistics?.test_details?.traffic_percentage || 0,
    created_at: aggregatedData.global_statistics?.test_details?.created_at || '',
    variants_amount: aggregatedData.global_statistics?.test_details?.variants_amount || 0,
    impression_limit: aggregatedData.global_statistics?.test_details?.impression_limit || 0,
    spent_impressions: aggregatedData.global_statistics?.test_details?.spent_impressions || 0
  }];

  const variantStats = aggregatedData.variant_statistics || [];

  const simplifiedVariantStats = variantStats.map(variant => ({
    created_at: variant.created_at,
    full_url: variant.full_url,
    variant_name: variant.variant_name,
    impressions: variant.impressions,
    conversions: variant.conversions,
    ctr: variant.ctr,
    avg_max_scroll_depth: variant.avg_max_scroll_depth,
    avg_time_on_page: variant.avg_time_on_page
  }));

  const filterEmptyData = (data) => data.filter(item => Object.values(item).some(value => value !== undefined && value !== null && value !== ''));

  const filterUnknownData = (data) => data.filter(item => item.name.toLowerCase() !== 'unknown');

  const utmSources = filterUnknownData(filterEmptyData(variantStats.flatMap(v => v.utm_sources ? Object.entries(v.utm_sources).map(([name, data]) => ({ name, ...data })) : [])));
  const utmMediums = filterUnknownData(filterEmptyData(variantStats.flatMap(v => v.utm_mediums ? Object.entries(v.utm_mediums).map(([name, data]) => ({ name, ...data })) : [])));
  const utmCampaigns = filterUnknownData(filterEmptyData(variantStats.flatMap(v => v.utm_campaigns ? Object.entries(v.utm_campaigns).map(([name, data]) => ({ name, ...data })) : [])));
  const utmTerms = filterUnknownData(filterEmptyData(variantStats.flatMap(v => v.utm_terms ? Object.entries(v.utm_terms).map(([name, data]) => ({ name, ...data })) : [])));
  const utmContents = filterUnknownData(filterEmptyData(variantStats.flatMap(v => v.utm_contents ? Object.entries(v.utm_contents).map(([name, data]) => ({ name, ...data })) : [])));
  const devices = filterUnknownData(filterEmptyData(variantStats.flatMap(v => v.devices ? Object.entries(v.devices).map(([name, data]) => ({ name, ...data })) : [])));
  const browsers = filterUnknownData(filterEmptyData(variantStats.flatMap(v => v.browsers ? Object.entries(v.browsers).map(([name, data]) => ({ name, ...data })) : [])));
  const os = filterUnknownData(filterEmptyData(variantStats.flatMap(v => v.os ? Object.entries(v.os).map(([name, data]) => ({ name, ...data })) : [])));
  const languages = filterUnknownData(filterEmptyData(variantStats.flatMap(v => v.languages ? Object.entries(v.languages).map(([name, data]) => ({ name, ...data })) : [])));
  const cities = filterUnknownData(filterEmptyData(variantStats.flatMap(v => v.cities ? Object.entries(v.cities).map(([name, data]) => ({ name, ...data })) : [])));
  const countries = filterUnknownData(filterEmptyData(variantStats.flatMap(v => v.countries ? Object.entries(v.countries).map(([name, data]) => ({ name, ...data })) : [])));

  const timelineStats = filterEmptyData(aggregatedData.data_timeline.map(item => ({
    variant_id: item.variant_id,
    variant_name: item.variant_name,
    day: item.day,
    impressions: item.impressions,
    conversions: item.conversions,
    ctr: item.ctr
  })));

  const exportData = {
    global_statistics: jsonToCSV(globalStats),
    test_details: jsonToCSV(testDetails),
    variant_statistics: jsonToCSV(simplifiedVariantStats),
    utm_sources: jsonToCSV(utmSources),
    utm_mediums: jsonToCSV(utmMediums),
    utm_campaigns: jsonToCSV(utmCampaigns),
    utm_terms: jsonToCSV(utmTerms),
    utm_contents: jsonToCSV(utmContents),
    devices: jsonToCSV(devices),
    browsers: jsonToCSV(browsers),
    os: jsonToCSV(os),
    languages: jsonToCSV(languages),
    cities: jsonToCSV(cities),
    countries: jsonToCSV(countries),
    data_timeline: jsonToCSV(timelineStats)
  };

  if (format === 'csv') {
    const zip = new JSZip();
    Object.keys(exportData).forEach(key => {
      if (exportData[key]) {
        zip.file(`${key}.csv`, exportData[key]);
      }
    });
    zip.generateAsync({ type: 'blob' }).then(content => {
      saveAs(content, 'splithub_test_report.zip');
    });
  } else if (format === 'xls') {
    const wb = XLSX.utils.book_new();
    Object.keys(exportData).forEach(key => {
      const csv = exportData[key];
      if (csv) {
        const rows = csv.split('\r\n').map(row => row.split(','));
        const sheet = XLSX.utils.aoa_to_sheet(rows);
        XLSX.utils.book_append_sheet(wb, sheet, key);
      }
    });
    XLSX.writeFile(wb, 'splithub_test_report.xlsx');
  }
};

export { handleExportReport };
