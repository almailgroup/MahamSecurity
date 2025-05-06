// 'use client'
// import ChatCompo from "@/components/common/chat/ChatCompo"
// import ChatSideBar from "@/components/common/chat/ChatSideBar"
// import { ContentLayout } from "@/components/layout/contentLayout"
// import { cn } from "@/lib/utils"
// import { useState } from "react"

// type Props = {}

// const Page = (props: Props) => {
//   const [toggle, setToggle] = useState(false)
//   return (
//     <ContentLayout title="Chat Module">
//       <div className="grid grid-cols-4 md:grid-cols-8 xxl:grid-cols-4 gap-4 xxl:gap-6">
//         <div className={cn("col-span-full md:col-span-3 xxl:col-span-1 md:block", !toggle == true ? 'hidden' : 'block')}>
//           <ChatSideBar toggle={toggle} setToggle={setToggle} />
//         </div>
//         <div className={cn("col-span-full md:col-span-5 xxl:col-span-3 md:block", toggle == true ? 'hidden' : 'block')}>
//           <ChatCompo toggle={toggle} setToggle={setToggle} />
//         </div>
//       </div>
//     </ContentLayout>
//   )
// }

// export default Page