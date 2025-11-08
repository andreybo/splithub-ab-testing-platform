import React, { useEffect } from 'react';
import ApexCharts from "apexcharts";

interface SeriesData {
  name: string;
  // Add other properties as needed
}

const LineChart = ({
  id,
  series = [] as SeriesData[],
  xaxis,
  yaxis,
  tooltip,
  isLoading = false,
  label,
  reload,
  height = 360,
  inerStyle = false,
  bestVariantName,
  avgYValue = 0,
  dashedLines = true, // New prop to control dashed lines
  showAnnotations = true, // New prop to control annotations
}) => {
  useEffect(() => {
    const colors = [
      "#ef4444", "#eab308", "#22c55e", "#3b82f6", "#a855f7",
      "#ec4899", "#f59e0b", "#84cc16", "#06b6d4", "#818cf8",
      "#e879f9", "#be123c", "#6b7280", "#92400e", "#5eead4"
    ];

    const options = {
      chart: {
        type: "line",
        toolbar: {
          show: true,
          tools: {
            download: true,
          },
        },
        height: height,
        width: "100%",
      },
      stroke: {
        width: series.map(s => s.name.includes(bestVariantName) ? 2 : 2),
        dashArray: series.map(s => dashedLines && !s.name.includes(bestVariantName) ? 2 : 0),
      },
      tooltip: { ...tooltip },
      grid: {
        show: true,
        padding: {
          left: inerStyle ? 10 : 30,
          right: inerStyle ? 0 : 30,
          top: 0,
          bottom: inerStyle ? 10 : 10,
        },
      },
      plotOptions: {
        bar: {
          barHeight: "95%",
          horizontal: false,
          distributed: true,
        },
      },
      dataLabels: {
        colors,
        enabled: false,
        textAnchor: "start",
        style: {
          colors: ["#fff"],
        },
        offsetX: 0,
        dropShadow: {
          enabled: true,
        },
      },
      series,
      xaxis: {
        labels: {
          show: true,
          style: {
            colors: "gray",
          },
        },
        type: 'datetime',
        ...xaxis,
      },
      yaxis: {
        ...yaxis,
      },
      legend: {
        colors,
        show: true,
        position: "bottom",
        horizontalAlign: "center",
        fontSize: "10px",
        onItemClick: {
          toggleDataSeries: true,
        },
        onItemHover: {
          highlightDataSeries: true,
        },
        itemMargin: {
          horizontal: inerStyle ? 5 : 15,
          vertical: 0,
        },
      },
      colors,
      annotations: showAnnotations ? {
        yaxis: [{
          y: avgYValue,
          borderColor: '#000',
          strokeDashArray: 0,
          borderWidth: 2,
          label: {
            borderColor: '#000',
            style: {
              color: '#fff',
              background: '#000',
            },
            text: `Avg: ${avgYValue}`,
          }
        }]
      } : {},
    };

    const chart = new ApexCharts(document.querySelector(`#${id}`), options);

    chart.render().then(() => {
      window.dispatchEvent(new Event("resize"));
      const yaxisLabels = document.querySelectorAll(`#${id}`);

      yaxisLabels.forEach((label) => {
        const element = label as HTMLElement;
        element.style.cursor = "pointer";
      });
    });

    return () => {
      if (chart && typeof chart.destroy === "function") {
        chart.destroy();
      }
    };
  }, [series, reload]);

  if (isLoading) {
    return (
      <>
        <div id={id} className="hidden"></div>
        <div className="flex items-baseline gap-4">
          <div className="w-[60px] bg-gray-200 rounded-t-lg h-48 dark:bg-gray-600 animate-pulse" />
          <div className="w-[60px] bg-gray-200 rounded-t-lg h-40 dark:bg-gray-600 animate-pulse" />
          <div className="w-[60px] bg-gray-200 rounded-t-lg h-28 dark:bg-gray-600 animate-pulse" />
          <div className="w-[60px] bg-gray-200 rounded-t-lg h-48 dark:bg-gray-600 animate-pulse" />
          <div className="w-[60px] bg-gray-200 rounded-t-lg h-40 dark:bg-gray-600 animate-pulse" />
          <div className="w-[60px] bg-gray-200 rounded-t-lg h-28 dark:bg-gray-600 animate-pulse" />
          <div className="w-[60px] bg-gray-200 rounded-t-lg h-48 dark:bg-gray-600 animate-pulse" />
          <div className="w-[60px] bg-gray-200 rounded-t-lg h-40 dark:bg-gray-600 animate-pulse" />
          <div className="w-[60px] bg-gray-200 rounded-t-lg h-28 dark:bg-gray-600 animate-pulse" />
        </div>
        <span className="sr-only">Loading...</span>
      </>
    );
  }

  if (inerStyle) {
    return <div id={id}></div>;
  }

  return (
    <div id={id}></div>
  );
};

export default LineChart;
