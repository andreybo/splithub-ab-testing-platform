import { FC } from "react";
import Card from "../ui/Card";
import { isEmpty, round } from "lodash";

interface Data {
  label: any;
  value: any;
}

interface EvaluationChartProps {
  title: string;
  data: Data[];
  isLoading?: boolean;
  showPercent?: boolean;
}

const EvaluationChart: FC<EvaluationChartProps> = ({
  title,
  data,
  isLoading = false,
  showPercent = false
}) => {
  const maxValue = Math.max(...data.map((item: any) => item.value));
  return isLoading ? (
    <Card>
      <div className="flex flex-col gap-4 max-h-[300px] overflow-auto pr-2">
        {[...Array(8).keys()].map((row) => (
          <div
            key={row}
            className="grid grid-cols-[0.4fr_1fr] gap-2 items-center"
          >
            <div className=" h-2.5 bg-gray-300 rounded-full dark:bg-gray-600 w-[70px] animate-pulse" />
            <div className=" h-2.5 bg-gray-300 rounded-full dark:bg-gray-600 w-full animate-pulse" />
          </div>
        ))}
      </div>
    </Card>
  ) : (
    <Card title={title}>
      <div className="min-h-[310px]">
        {isEmpty(data) ? (
          <div className="text-sm font-medium dark:text-gray-400 flex items-center justify-center h-full">
            Try changing the filters to see some reports.
          </div>
        ) : (
          <div className="flex flex-col gap-2 max-h-[300px] overflow-auto pr-2">
            {data.map((reports: Data, index) => {
              const percent = Math.ceil((reports.value / maxValue) * 100);
              return (
                <div
                  className="grid grid-cols-[0.4fr_1fr] gap-2 items-center"
                  key={index}
                >
                  <div className="text-sm text-gray-900 dark:text-white truncate">
                    {reports.label}
                  </div>
                  <div className="w-full bg-gray-200 rounded-full dark:bg-gray-700 h-4 relative">
                    <div
                      className="relative h-full z-0"
                      style={{
                        clipPath: `polygon(0 0, ${percent}% 0, ${percent}% 100%, 0 100%)`,
                        WebkitClipPath: `polygon(0 0, ${percent}% 0, ${percent}% 100%, 0 100%)`, // For Webkit browsers
                        borderRadius: "9999px",
                      }}
                    >
                      <div
                        style={{
                          background: `linear-gradient(90deg, #e03045 10%, #FFB600 50%, #35d99e 100%)`,
                          width: "100%",
                          borderRadius: "9999px",
                        }}
                        className="absolute inset-0"
                      ></div>
                    </div>
                    <span
                      className={`text-xs font-medium text-center leading-none absolute left-4 top-0 z-1 h-full flex items-center ${
                        reports.value > 0.1
                          ? "text-white"
                          : "text-gray-900 dark:text-white"
                      }`}
                    >
                      {showPercent ? `${percent}%`  :round(reports.value, 6)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
};

export default EvaluationChart;
