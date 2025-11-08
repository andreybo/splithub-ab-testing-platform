import Card from '../ui/Card';

const TargetingRulesPreview = ({ rules = [] }) => {
  if (!rules || rules.length === 0) {
    return (
      <Card className="p-4 bg-gray-50">
        <p className="text-sm text-gray-600 text-center">
          No targeting rules configured. The experiment will be shown to all users within the traffic allocation.
        </p>
      </Card>
    );
  }

  const formatRuleDescription = (rule) => {
    const { rule_type, rule_config, is_include } = rule;
    const action = is_include ? 'Show to' : 'Hide from';

    switch (rule_type) {
      case 'url_targeting':
        const urlPatterns = rule_config.url_patterns || [];
        const urlMatch = rule_config.url_match_type || 'exact';
        return `${action} users on URLs that ${urlMatch} match: ${urlPatterns.join(', ')}`;

      case 'device_type':
        const devices = rule_config.device_types || [];
        return `${action} users on ${devices.join(', ')} devices`;

      case 'visitor_type':
        const visitorTypes = rule_config.visitor_types || [];
        return `${action} ${visitorTypes.join(' and ')} visitors`;

      case 'country':
        const countries = rule_config.countries || [];
        return `${action} users from ${countries.join(', ')}`;

      case 'region':
        const regions = rule_config.regions || [];
        return `${action} users from regions: ${regions.join(', ')}`;

      case 'city':
        const cities = rule_config.cities || [];
        return `${action} users from cities: ${cities.join(', ')}`;

      case 'browser_language':
        const languages = rule_config.browser_languages || [];
        return `${action} users with browser language: ${languages.join(', ')}`;

      case 'traffic_source':
        const sources = [];
        if (rule_config.utm_sources?.length) {
          sources.push(`UTM source: ${rule_config.utm_sources.join(', ')}`);
        }
        if (rule_config.utm_mediums?.length) {
          sources.push(`UTM medium: ${rule_config.utm_mediums.join(', ')}`);
        }
        if (rule_config.utm_campaigns?.length) {
          sources.push(`UTM campaign: ${rule_config.utm_campaigns.join(', ')}`);
        }
        return `${action} users from traffic sources with ${sources.join(' and ')}`;

      case 'referrer':
        const referrers = rule_config.referrer_patterns || [];
        const referrerMatch = rule_config.referrer_match_type || 'exact';
        return `${action} users with referrer that ${referrerMatch} matches: ${referrers.join(', ')}`;

      case 'url_parameter':
        const params = rule_config.url_parameters || [];
        const paramDescriptions = params.map(p =>
          `${p.parameter_name} ${p.match_type || 'equals'} ${p.parameter_value || 'any value'}`
        );
        return `${action} users with URL parameters: ${paramDescriptions.join(' and ')}`;

      case 'browser':
        const browsers = rule_config.browsers || [];
        return `${action} users using ${browsers.join(', ')} browsers`;

      case 'os':
        const os = rule_config.operating_systems || [];
        return `${action} users using ${os.join(', ')} operating systems`;

      case 'segment':
        const attributes = rule_config.segment_attributes || [];
        const attrDescriptions = attributes.map(a =>
          `${a.attribute_name} ${a.operator || 'equals'} ${a.attribute_value || 'any value'}`
        );
        return `${action} users with custom attributes: ${attrDescriptions.join(' and ')}`;

      case 'event':
        const events = rule_config.event_names || [];
        return `${action} users who triggered events: ${events.join(', ')}`;

      case 'ip_exclusion':
        const ips = rule_config.ip_addresses || [];
        const ranges = rule_config.ip_ranges || [];
        const ipDescriptions = [...ips, ...ranges];
        return `${action} users with IP addresses: ${ipDescriptions.join(', ')}`;

      default:
        return `${action} users matching ${rule_type} criteria`;
    }
  };

  const getRuleIcon = (ruleType) => {
    const icons = {
      url_targeting: '🔗',
      device_type: '📱',
      visitor_type: '👤',
      country: '🌍',
      region: '🗺️',
      city: '🏙️',
      browser_language: '🗣️',
      traffic_source: '🚀',
      referrer: '👈',
      url_parameter: '🔍',
      browser: '🌐',
      os: '💻',
      segment: '🎯',
      event: '📊',
      ip_exclusion: '🚫'
    };
    return icons[ruleType] || '⚙️';
  };

  const includeRules = rules.filter(rule => rule.is_include);
  const excludeRules = rules.filter(rule => !rule.is_include);

  return (
    <Card className="p-4">
      <h4 className="font-medium text-gray-900 mb-3">Targeting Rules Summary</h4>

      <div className="space-y-4">
        {includeRules.length > 0 && (
          <div>
            <h5 className="text-sm font-medium text-green-700 mb-2 flex items-center">
              <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
              Include Rules ({includeRules.length})
            </h5>
            <div className="space-y-2">
              {includeRules.map((rule, index) => (
                <div key={index} className="flex items-start space-x-2 text-sm">
                  <span className="text-lg">{getRuleIcon(rule.rule_type)}</span>
                  <span className="text-gray-700 flex-1">
                    {formatRuleDescription(rule)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {excludeRules.length > 0 && (
          <div>
            <h5 className="text-sm font-medium text-red-700 mb-2 flex items-center">
              <span className="w-2 h-2 bg-red-500 rounded-full mr-2"></span>
              Exclude Rules ({excludeRules.length})
            </h5>
            <div className="space-y-2">
              {excludeRules.map((rule, index) => (
                <div key={index} className="flex items-start space-x-2 text-sm">
                  <span className="text-lg">{getRuleIcon(rule.rule_type)}</span>
                  <span className="text-gray-700 flex-1">
                    {formatRuleDescription(rule)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border-t pt-3 mt-4">
          <div className="bg-blue-50 p-3 rounded-md">
            <p className="text-sm text-blue-800">
              <strong>Evaluation Logic:</strong> Users must match ALL include rules (if any) AND must NOT match ANY exclude rules to see the experiment.
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default TargetingRulesPreview;