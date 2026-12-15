// @ts-nocheck
import { Calendar, DoorOpen, ClipboardList, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { Fragment } from "react";

export default function Cards() {
  return (
    <div className="bg-white relative rounded-[12px] size-full" data-name="Cards">
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[12px]" />
      <div className="flex flex-row items-stretch size-full">
        <div className="box-border content-stretch flex flex-wrap lg:flex-nowrap items-stretch justify-between p-3 md:p-4 lg:p-5 relative size-full gap-4 lg:gap-0">
          {[
            { value: "15", title: "Total Bookings Today", metric: "10.2", change: "+1.01% this week", trend: "up", icon: <Calendar className="w-5 h-5 md:w-6 md:h-6 text-brand" /> },
            { value: "14", title: "Available Rooms", metric: "3.1", change: "+0.49% this week", trend: "up", icon: <DoorOpen className="w-5 h-5 md:w-6 md:h-6 text-brand" /> },
            { value: "45", title: "Occupied Rooms", metric: "2.56", change: "-0.91% this week", trend: "down", icon: <DoorOpen className="w-5 h-5 md:w-6 md:h-6 text-brand" /> },
            { value: "20", title: "Pending Tasks", metric: "7.2", change: "+1.51% this week", trend: "up", icon: <ClipboardList className="w-5 h-5 md:w-6 md:h-6 text-brand" /> },
            { 
              value: "GH₵ 124,854", 
              title: "Revenue Today", 
              metric: "7.2", 
              change: "+1.51% this week", 
              trend: "up", 
              icon: <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" viewBox="0 0 24 24">
                <path d="M18.6375 14.7927C19.2215 13.4052 19.3559 11.8695 19.0219 10.4016C18.6879 8.93374 17.9022 7.60745 16.7753 6.60923C15.6485 5.611 14.2371 4.99104 12.7397 4.83651C11.2422 4.68197 9.73396 5.00064 8.427 5.7477L7.5342 4.1844C8.90007 3.40375 10.4468 2.99493 12.02 2.99872C13.5932 3.00251 15.1379 3.41878 16.5 4.206C20.541 6.5388 22.089 11.5338 20.2053 15.699L21.4131 16.3956L17.6646 18.3882L17.5161 14.1456L18.6375 14.7927V14.7927ZM5.3625 9.2073C4.77853 10.5948 4.6441 12.1305 4.97812 13.5984C5.31215 15.0663 6.09781 16.3925 7.22467 17.3908C8.35152 18.389 9.76289 19.009 11.2603 19.1635C12.7578 19.318 14.266 18.9994 15.573 18.2523L16.4658 19.8156C15.0999 20.5962 13.5532 21.0051 11.98 21.0013C10.4068 20.9975 8.86209 20.5812 7.5 19.794C3.459 17.4612 1.911 12.4662 3.7947 8.301L2.586 7.6053L6.3345 5.6127L6.483 9.8553L5.3616 9.2082L5.3625 9.2073ZM8.85 13.8H13.8C13.9193 13.8 14.0338 13.7526 14.1182 13.6682C14.2026 13.5838 14.25 13.4693 14.25 13.35C14.25 13.2307 14.2026 13.1162 14.1182 13.0318C14.0338 12.9474 13.9193 12.9 13.8 12.9H10.2C9.60326 12.9 9.03097 12.6629 8.60901 12.241C8.18705 11.819 7.95 11.2467 7.95 10.65C7.95 10.0533 8.18705 9.48097 8.60901 9.05901C9.03097 8.63705 9.60326 8.4 10.2 8.4H11.1V7.5H12.9V8.4H15.15V10.2H10.2C10.0807 10.2 9.96619 10.2474 9.8818 10.3318C9.79741 10.4162 9.75 10.5307 9.75 10.65C9.75 10.7693 9.79741 10.8838 9.8818 10.9682C9.96619 11.0526 10.0807 11.1 10.2 11.1H13.8C14.3967 11.1 14.969 11.3371 15.391 11.759C15.8129 12.181 16.05 12.7533 16.05 13.35C16.05 13.9467 15.8129 14.519 15.391 14.941C14.969 15.3629 14.3967 15.6 13.8 15.6H12.9V16.5H11.1V15.6H8.85V13.8Z" fill="#0E6656" />
              </svg>
            }
          ].map((card, index) => (
            <Fragment key={index}>
              {/* Card */}
              <div className="content-stretch flex flex-col gap-2 md:gap-3 items-start relative shrink-0 w-full sm:w-[calc(50%-1rem)] lg:w-[210px] xl:w-[210px] self-stretch">
                <div className="content-stretch flex items-start justify-between relative shrink-0 w-full">
                  <div className="content-stretch flex flex-col items-start leading-[1.5] relative shrink-0 text-[#0e121b] text-nowrap whitespace-pre">
                    <p className="relative shrink-0 text-lg md:text-xl lg:text-2xl font-bold">{card.value}</p>
                    <p className="relative shrink-0 text-xs md:text-sm lg:text-base">{card.title}</p>
                  </div>
                  <div className="bg-white box-border content-stretch flex gap-[10px] items-start p-2 md:p-2.5 relative rounded-lg md:rounded-xl border border-gray-200 shrink-0">
                    {card.icon}
                  </div>
                </div>
                <div className="content-stretch flex gap-2 md:gap-3 items-start relative shrink-0 w-full mt-auto">
                  <div className="content-stretch flex gap-1 md:gap-2 items-center relative shrink-0">
                    {card.trend === "up" ? (
                      <ArrowUpRight className="w-4 h-4 md:w-5 md:h-5 text-[#1FC16B]" />
                    ) : (
                      <ArrowDownLeft className="w-4 h-4 md:w-5 md:h-5 text-[#FB3748]" />
                    )}
                    <p className="leading-[1.5] relative shrink-0 text-[#525866] text-xs md:text-sm text-nowrap whitespace-pre">{card.metric}</p>
                  </div>
                  <p className="basis-0 grow leading-[1.5] min-h-px min-w-px relative shrink-0 text-[#525866] text-xs md:text-sm">{card.change}</p>
                </div>
              </div>

              {/* Divider - Hidden on mobile, shown on large screens */}
              {index < 4 && (
                <div className="hidden lg:flex h-[calc(1px*((var(--transform-inner-width)*1)+(var(--transform-inner-height)*0)))] items-center justify-center relative shrink-0 w-[calc(1px*((var(--transform-inner-height)*1)+(var(--transform-inner-width)*0)))]" style={{ "--transform-inner-width": "102", "--transform-inner-height": "0" } as React.CSSProperties}>
                  <div className="flex-none rotate-[90deg]">
                    <div className="h-0 relative w-[102px]">
                      <div className="absolute bottom-0 left-0 right-0 top-[-1px]">
                        <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 102 1">
                          <line stroke="#E1E4EA" strokeLinecap="round" x1="0.5" x2="101.5" y1="0.5" y2="0.5" />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}