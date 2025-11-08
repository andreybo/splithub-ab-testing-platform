import React, { useEffect, useRef } from 'react';
import ApexCharts from 'apexcharts';
import 'react-tooltip/dist/react-tooltip.css'
import { Tooltip } from 'react-tooltip'

const RelevanceChart = ({ relevanceValue }) => {
  const chartRef = useRef(null);

  useEffect(() => {
    const options = {
      chart: {
        height: 250,
        type: 'radialBar',
        offsetY: -10,
      },
      plotOptions: {
        radialBar: {
          startAngle: -135,
          endAngle: 135,
          hollow: {
            margin: 0,
            size: '70%',
            background: '#fff',
            image: undefined,
            imageOffsetX: 0,
            imageOffsetY: 0,
            position: 'front',
          },
          track: {
            background: '#e7e7e7',
            strokeWidth: '67%',
            margin: 0,
          },
          dataLabels: {
            show: true,
            name: {
              offsetY: -10,
              show: false, // Hide the name label
              color: '#888',
              fontSize: '13px'
            },
            value: {
              formatter: function(val) {
                return parseInt(val);
              },
              color: '#111',
              fontSize: '30px',
              show: true,
            }
          }
        }
      },
      fill: {
        type: 'gradient',
        gradient: {
          shade: 'dark',
          type: 'horizontal',
          shadeIntensity: 0.5,
          gradientToColors: ['#ABE5A1'],
          inverseColors: true,
          opacityFrom: 1,
          opacityTo: 1,
          stops: [0, 100]
        }
      },
      series: [relevanceValue],
      stroke: {
        lineCap: 'round'
      },
      // Remove or set labels to an empty array to hide it
      labels: [],
    };
  
    const chart = new ApexCharts(chartRef.current, options);
    chart.render();
  
    return () => {
      chart.destroy();
    };
  }, [relevanceValue]);
  

  return (
    <div className='flex flex-col gap-0 items-center justify-center'>
      <div ref={chartRef}></div>
      <div className='flex flex-row gap-1 items-center justify-center mt-2'>
        <span className='text-sm text-gray-500'>Conversion Quality</span>
        <Tooltip id="conversion-quality-tooltip" className="max-w-xs"/>
        <span 
          data-tooltip-id="conversion-quality-tooltip" 
          data-tooltip-content="Conversion Quality indicates how consistent the conversion rate is over time. If the conversion rate is higher at the beginning of the test and lower at the end, the conversion result is not high and not accurate as it fluctuates, and it's better to continue testing. The minimum is 0 and the maximum is 100." 
          className="cursor-help material-symbols-outlined text-[18px] text-blue-500 hover:text-blue-700"
        >
          info
        </span>
      </div>
    </div>
  );
};

export default RelevanceChart;