import { useEffect } from "react";
import ApexCharts from "apexcharts";
import Card from "../ui/Card";

interface LineChartProps {
  id: string;
  label?: string;
  series: any[];
  xaxis?: object;
  tooltip?: object;
  isLoading?: boolean;
  inerStyle?: boolean;
  height?: number;
  reload?: boolean;
}

const LineChart = ({
  id,
  series = [],
  xaxis,
  isLoading = false,
  label,
  reload,
  tooltip,
  height = 300,
  inerStyle = false,
}: LineChartProps) => {
  useEffect(() => {
    const options = {
      chart: {
        type: "bar",
        toolbar: {
          show: false,
          tools: {
            download: false,
          },
        },
        height: height,
        width: "100%",
        stacked: true,
        // Adjust margins directly on the chart if needed
        sparkline: {
          enabled: true, // This removes all paddings and makes the chart only show the series without any padding.
        },
      },
      tooltip: { ...tooltip },
      grid: {
        show: false,
      },
      dataLabels: {
        enabled: false,
      },
      series,
      xaxis: {
        labels: {
          show: false,
        },
        ...xaxis,
      },
      yaxis: {
        labels: {
          show: false,
        },
      },
      legend: {
        show: false,
      },
      colors: [
        "#F3B415",
        "#F27036",
        "#663F59",
        "#6A6E94",
        "#4E88B4",
        "#00A7C6",
        "#18D8D8",
        "#A9D794",
        "#46AF78",
        "#A93F55",
        "#8C5E58",
        "#2176FF",
        "#33A1FD",
        "#7A918D",
        "#BAFF29",
      ],
    };

    const chart = new ApexCharts(document.querySelector(`#${id}`), options);

    chart.render().then(() => {
      window.dispatchEvent(new Event("resize"));
      // After the chart is rendered, add click listeners to y-axis labels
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
      <Card>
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
      </Card>
    );
  }

  if (inerStyle) {
    return <div id={id}></div>;
  }

  return (
    <Card title={label}>
      <div id={id}></div>
    </Card>
  );
};

export default LineChart;
