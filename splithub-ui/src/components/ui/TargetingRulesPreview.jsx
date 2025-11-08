import React from 'react';

const TargetingRulesPreview = ({ rules }) => {
  if (!rules || rules.length === 0) {
    return (
      <div className="text-sm text-gray-500 italic">
        No targeting rules configured - showing to all users
      </div>
    );
  }

  const getRuleDescription = (rule) => {
    const config = rule.rule_config || {};
    const action = rule.is_include ? 'Include' : 'Exclude';

    switch (rule.rule_type) {
      case 'device_type':
        return `${action} ${config.device_types?.join(', ') || 'all'} devices`;

      case 'visitor_type':
        return `${action} ${config.visitor_types?.join(', ') || 'all'} visitors`;

      case 'country':
        return `${action} users from ${config.countries?.join(', ') || 'all countries'}`;

      case 'browser_language':
        return `${action} ${config.browser_languages?.join(', ') || 'all'} language users`;

      case 'traffic_source':
        const sources = [];
        if (config.utm_sources?.length) sources.push(`source: ${config.utm_sources.join(', ')}`);
        if (config.utm_mediums?.length) sources.push(`medium: ${config.utm_mediums.join(', ')}`);
        if (config.utm_campaigns?.length) sources.push(`campaign: ${config.utm_campaigns.join(', ')}`);
        return `${action} traffic ${sources.join(' + ') || 'from any source'}`;

      case 'url_targeting':
        return `${action} URLs ${config.url_match_type || 'matching'} ${config.url_patterns?.join(', ') || 'any pattern'}`;

      case 'browser':
        return `${action} ${config.browsers?.join(', ') || 'all'} browsers`;

      case 'os':
        return `${action} ${config.operating_systems?.join(', ') || 'all'} operating systems`;

      case 'ip_exclusion':
        const ips = [];
        if (config.ip_addresses?.length) ips.push(`IPs: ${config.ip_addresses.join(', ')}`);
        if (config.ip_ranges?.length) ips.push(`ranges: ${config.ip_ranges.join(', ')}`);
        return `${action} ${ips.join(' + ') || 'specified IPs'}`;

      default:
        return `${action} users matching ${rule.rule_type} rules`;
    }
  };

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium text-gray-700">Active Targeting Rules:</div>
      <div className="space-y-1">
        {rules
          .sort((a, b) => (a.priority || 0) - (b.priority || 0))
          .map((rule, index) => (
            <div
              key={rule.rule_id || index}
              className={`text-sm px-3 py-2 rounded-md ${rule.is_include
                  ? 'bg-green-50 text-green-800 border border-green-200'
                  : 'bg-red-50 text-red-800 border border-red-200'
                }`}
            >
              <div className="flex items-center justify-between">
                <span>{getRuleDescription(rule)}</span>
                <span className="text-xs opacity-75">
                  Priority {rule.priority || index + 1}
                </span>
              </div>
            </div>
          ))
        }
      </div>
      <div className="text-xs text-gray-500 mt-2">
        Rules are evaluated in priority order. First matching rule determines user eligibility.
      </div>
    </div>
  );
};

export default TargetingRulesPreview;
