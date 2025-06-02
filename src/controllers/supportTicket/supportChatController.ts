import { Request, Response } from "express";
import { UserPayload } from "../../utils/interface/user";

async function createTicket(req: Request, res: Response) {
    const { senderType, subject, message, mediaMessage, msgType } = req.body;
    const { userType, _id: loginUserId } = req.user as UserPayload;
    // if (senderType == 3) return throwError(AppString.not_found("User"), 404);
    // let ticketNo = new Date().getTime();
    // let userId = req.user._id;
    // const userData = await userFind(String(userId), senderType)
    // if (!userData.status) return throwError(AppString.not_found(senderType == 1 ? "Patient" : senderType == 2 ? "Doctor" : "User"), 404);
    // const ticketData = await SupportTicketModel.create({
    //     userId,
    //     subject,
    //     message,
    //     mediaMessage,
    //     ticketNo,
    //     msgType,
    //     senderType
    // })
    // const chatData = await SupportChatModel.create({
    //     ticketId: ticketData?._id,
    //     senderId: userId,
    //     senderType,
    //     message,
    //     mediaMessage,
    //     msgType
    // })
    // const ticketObj = {
    //     subject: ticketData?.subject,
    //     ticketId: chatData?.ticketId,
    //     senderType: chatData?.senderType,
    //     message: chatData?.message,
    //     mediaMessage: chatData?.mediaMessage,
    //     msgType: chatData?.msgType,
    //     createdAt: new Date(),
    //     name: `${userData?.data?.firstName} ${userData?.data?.lastName}`,
    // };
    // io.emit("createTicket", ticketObj);
    // return res.json(await prepareSuccessResponse(req, ticketObj, AppString.ticket_created_successfully))
}

// async function listOfTicket(req: Request, res: Response) {
//     let userId = req.user._id;
//     const page = parseInt(req.query.page as string) || 1;
//     const limit = parseInt(req.query.limit as string) || 10;
//     const skip = (page - 1) * limit;
//     const searchQuery: any = {};

//     if (Number(req.query.senderType) != 3) {
//         searchQuery.userId = userId;
//     }

//     const tickets = await SupportTicketModel.aggregate([
//         {
//             $sort: { createdAt: -1 }
//         },
//         {
//             $match: searchQuery,
//         },
//         {
//             $project: {
//                 _id: 0,
//                 userId: 1,
//                 ticketId: "$_id",
//                 subject: 1,
//                 message: 1,
//                 mediaMessage: 1,
//                 status: 1,
//                 msgType: 1,
//                 senderType: 1,
//                 createdAt: 1,
//                 ticketNo: 1,

//             },
//         },
//         {
//             $skip: skip,
//         },
//         {
//             $limit: limit,
//         },
//     ]);
//     const totalDocuments = await SupportTicketModel.find(searchQuery).countDocuments();
//     return res.json(await preparePaginationResponse(req, tickets, { page, perPage: limit, total: totalDocuments }))
// }

// async function listAdminTicket(req: Request, res: Response) {
//     let userId = req.user._id;
//     const page = parseInt(req.query.page as string) || 1;
//     const limit = parseInt(req.query.limit as string) || 10;
//     const skip = (page - 1) * limit;
//     const searchQuery: any = {};
//     const search = req.query.search as string;
//     const senderType = req.query.senderType ? parseInt(req.query.senderType as string) : undefined;
//     const status = req.query.status ? parseInt(req.query.status as string) : undefined;
//     // const filterOption: any = req.query.filterOption;
//     if (search) {
//         const trimmedSearch = search.trim();
//         const regex = new RegExp(trimmedSearch, "i");
//         searchQuery.$or = [
//             { subject: regex },
//             { ticketNo: regex },
//             { "name": regex },
//         ];
//     }
//     if (senderType !== undefined) { searchQuery.senderType = senderType }
//     if (status !== undefined) searchQuery.status = status;
//     // if (filterOption) {
//     //     if (Number(filterOption) === 3) {
//     //         searchQuery.status = { $in: [1, 2] };
//     //     } else {
//     //         searchQuery.status = Number(filterOption);
//     //     }
//     // }

//     const tickets = await SupportTicketModel.aggregate([
//         {
//             $lookup: {
//                 from: "patients",
//                 localField: "userId",
//                 foreignField: "_id",
//                 as: "patientData",
//             },
//         },
//         { $unwind: { path: "$patientData", preserveNullAndEmptyArrays: true } },
//         {
//             $lookup: {
//                 from: "doctors",
//                 localField: "userId",
//                 foreignField: "_id",
//                 as: "doctorData",
//             },
//         },
//         { $unwind: { path: "$doctorData", preserveNullAndEmptyArrays: true } },
//         {
//             $project: {
//                 _id: 0,
//                 userId: 1,
//                 ticketId: "$_id",
//                 subject: 1,
//                 message: 1,
//                 mediaMessage: 1,
//                 status: 1,
//                 msgType: 1,
//                 senderType: 1,
//                 createdAt: 1,
//                 ticketNo: 1,
//                 name: {
//                     $switch: {
//                         branches: [
//                             {
//                                 case: { $eq: ["$senderType", 1] },
//                                 then: { $concat: ["$patientData.firstName", " ", "$patientData.lastName"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 2] },
//                                 then: { $concat: ["$doctorData.firstName", " ", "$doctorData.lastName"] }
//                             },
//                         ],
//                         default: "User"
//                     }
//                 }
//             },
//         },
//         { $match: searchQuery, },
//         // {
//         //     $addFields: {
//         //         statusOrder: {
//         //             $switch: {
//         //                 branches: [
//         //                     { case: { $eq: ["$status", 1] }, then: 1 }, // Open
//         //                     { case: { $eq: ["$status", 2] }, then: 2 }, // Admin Response
//         //                     { case: { $eq: ["$status", 0] }, then: 3 }  // Closed
//         //                 ],
//         //                 default: 4 // Default case (if status is not 0, 1, or 2)
//         //             }
//         //         }
//         //     }
//         // },
//         // { $sort: { statusOrder: 1, createdAt: -1 } },
//         { $sort: { createdAt: -1 } },
//         { $skip: skip, },
//         { $limit: limit, },
//     ]);
//     const totalDocuments = await SupportTicketModel.find(searchQuery).countDocuments();
//     return res.json(await preparePaginationResponse(req, tickets, { page, perPage: limit, total: totalDocuments }))
// }

// async function getTicketData(req: Request, res: Response) {
//     const { id } = req.query;
//     if (!id) { return throwError(AppString.support_ticket_id_required, 400) }
//     let ticketDetails = await SupportTicketModel.aggregate([
//         {
//             $match: { _id: new mongoose.Types.ObjectId(id as string) }
//         },
//         {
//             $lookup: {
//                 from: "patients",
//                 localField: "userId",
//                 foreignField: "_id",
//                 as: "patientData",
//             },
//         },
//         { $unwind: { path: "$patientData", preserveNullAndEmptyArrays: true } },
//         {
//             $lookup: {
//                 from: "doctors",
//                 localField: "userId",
//                 foreignField: "_id",
//                 as: "doctorData",
//             },
//         },
//         { $unwind: { path: "$doctorData", preserveNullAndEmptyArrays: true } },
//         {
//             $lookup: {
//                 from: "admins",
//                 localField: "userId",
//                 foreignField: "_id",
//                 as: "adminData",
//             },
//         },
//         { $unwind: { path: "$adminData", preserveNullAndEmptyArrays: true } },
//         {
//             $project: {
//                 userId: 1,
//                 ticketId: "$_id",
//                 subject: 1,
//                 message: 1,
//                 mediaMessage: 1,
//                 status: 1,
//                 msgType: 1,
//                 senderType: 1,
//                 createdAt: 1,
//                 ticketNo: 1,
//                 firstName: {
//                     $switch: {
//                         branches: [
//                             {
//                                 case: { $eq: ["$senderType", 1] },
//                                 then: "$patientData.firstName"
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 2] },
//                                 then: "$doctorData.firstName"
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 3] },
//                                 then: "$adminData.name"
//                             }
//                         ],
//                         default: "User"
//                     }
//                 },
//                 lastName: {
//                     $switch: {
//                         branches: [
//                             {
//                                 case: { $eq: ["$senderType", 1] },
//                                 then: "$patientData.lastName"
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 2] },
//                                 then: "$doctorData.lastName"
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 3] },
//                                 then: "$adminData.name"
//                             }
//                         ],
//                         default: "User"
//                     }
//                 },
//                 name: {
//                     $switch: {
//                         branches: [
//                             {
//                                 case: { $eq: ["$senderType", 1] },
//                                 then: { $concat: ["$patientData.firstName", " ", "$patientData.lastName"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 2] },
//                                 then: { $concat: ["$doctorData.firstName", " ", "$doctorData.lastName"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 3] },
//                                 then: { $concat: ["$adminData.name"] }
//                             }
//                         ],
//                         default: "User"
//                     }
//                 },
//                 profileImage: {
//                     $switch: {
//                         branches: [
//                             {
//                                 case: { $eq: ["$senderType", 1] },
//                                 then: { $ifNull: ["$patientData.profileImage", "null"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 2] },
//                                 then: { $ifNull: ["$doctorData.profileImage", "null"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 3] },
//                                 then: { $ifNull: ["$adminData.image", "null"] }
//                             },
//                         ],
//                         default: "null"
//                     }
//                 }
//             },
//         },
//     ])
//     if (ticketDetails.length > 0) {
//         return res.json(await prepareSuccessResponse(req, ticketDetails[0]))
//     }
//     return res.json(await prepareSuccessResponse(req, []))
// }

// async function sendMessage(req: Request, res: Response) {
//     const { ticketId, senderType, message, mediaMessage, msgType } = <SendMessageCreatePayload>req.body;
//     let userId = req.user._id;
//     const userData = await userFind(String(userId), senderType)
//     if (!userData.status) return throwError(AppString.not_found(senderType == 1 ? "Patient" : senderType == 2 ? "Doctor" : senderType == 3 ? "Admin" : "User"), 404);
//     const findTicket = await SupportTicketModel.findOne({ _id: ticketId });
//     if (!findTicket) {
//         return throwError(AppString.ticket_not_found, 404);
//     }
//     // if (findTicket?.status == 0) {
//     //     throw throwError(AppString.ticket_is_closed, 422);
//     // }
//     // await SupportTicketModel.updateOne(
//     //     { _id: ticketId },
//     //     { $set: { status: senderType == 3 ? 2 : 1 } },
//     // );
//     const updateQuery = senderType === 3 ? { $set: { status: 2 } } : {};
//     if (Object.keys(updateQuery).length > 0) {
//         await SupportTicketModel.updateOne(
//             { _id: ticketId },
//             updateQuery
//         );
//     }
//     if (findTicket?.status == 0 && senderType !== 3) {
//         await SupportTicketModel.updateOne(
//             { _id: ticketId },
//             { $set: { status: 1 } }
//         );
//     }
//     const chatData = await SupportChatModel.create({
//         ticketId,
//         senderId: userId,
//         senderType,
//         message,
//         mediaMessage,
//         msgType
//     })
//     const ticketObj = {
//         _id: chatData?._id,
//         ticketId: chatData?.ticketId,
//         senderType: chatData?.senderType,
//         message: chatData?.message,
//         mediaMessage: chatData?.mediaMessage,
//         msgType: chatData?.msgType,
//         createdAt: new Date(),
//         name: senderType == 3 ? userData?.data?.name : `${userData?.data?.firstName} ${userData?.data?.lastName}`,
//     };
//     io.to(String(chatData?.ticketId))?.emit("supportSendMessage", [ticketObj]);
//     if (senderType === 3) {
//         io.to(String(ticketId))?.emit("adminRespond", { ticketId, message: AppString.admin_responded });
//     }
//     if (findTicket?.status == 0 && senderType !== 3) {
//         io.to(String(ticketId))?.emit("closeToPending", { ticketId });
//     }
//     return res.json(await prepareSuccessResponse(req, ticketObj, AppString.message_sent_successfully))
// }

// async function chatListMessages(req: Request, res: Response) {
//     const { ticketId } = req.query;
//     const page = parseInt(req.query.page as string) || 1;
//     const limit = parseInt(req.query.limit as string) || 10;
//     const skip = (page - 1) * limit;
//     const searchQuery: any = {};
//     searchQuery.ticketId = new mongoose.Types.ObjectId(ticketId as string);
//     const ticketMessages = await SupportChatModel.aggregate([
//         {
//             $sort: { createdAt: -1 },
//         },
//         {
//             $match: searchQuery,
//         },
//         {
//             $lookup: {
//                 from: "patients",
//                 localField: "senderId",
//                 foreignField: "_id",
//                 as: "patientData",
//             },
//         },
//         { $unwind: { path: "$patientData", preserveNullAndEmptyArrays: true } },
//         {
//             $lookup: {
//                 from: "doctors",
//                 localField: "senderId",
//                 foreignField: "_id",
//                 as: "doctorData",
//             },
//         },
//         { $unwind: { path: "$doctorData", preserveNullAndEmptyArrays: true } },
//         {
//             $lookup: {
//                 from: "admins",
//                 localField: "senderId",
//                 foreignField: "_id",
//                 as: "adminData",
//             },
//         },
//         { $unwind: { path: "$adminData", preserveNullAndEmptyArrays: true } },
//         {
//             $project: {
//                 id: 1,
//                 ticketId: 1,
//                 message: 1,
//                 mediaMessage: 1,
//                 msgType: 1,
//                 senderType: 1,
//                 createdAt: 1,
//                 senderId: 1,
//                 name: {
//                     $switch: {
//                         branches: [
//                             {
//                                 case: { $eq: ["$senderType", 1] },
//                                 then: { $concat: ["$patientData.firstName", " ", "$patientData.lastName"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 2] },
//                                 then: { $concat: ["$doctorData.firstName", " ", "$doctorData.lastName"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 3] },
//                                 then: { $concat: ["$adminData.name"] }
//                             }
//                         ],
//                         default: "User"
//                     }
//                 },
//             },
//         },
//         {
//             $skip: skip,
//         },
//         {
//             $limit: limit,
//         },
//     ]);
//     const totalDocuments = await SupportChatModel.find(searchQuery).countDocuments();
//     return res.json(await preparePaginationResponse(req, ticketMessages, { page, perPage: limit, total: totalDocuments }))
// }

// async function adminChatListMessages(req: Request, res: Response) {
//     const { ticketId } = req.query;
//     const page = parseInt(req.query.page as string) || 1;
//     const limit = parseInt(req.query.limit as string) || 100;
//     const skip = (page - 1) * limit;
//     const searchQuery: any = {};
//     searchQuery.ticketId = new mongoose.Types.ObjectId(ticketId as string);
//     const ticketMessages = await SupportChatModel.aggregate([
//         {
//             $match: searchQuery,
//         },
//         {
//             $lookup: {
//                 from: "patients",
//                 localField: "senderId",
//                 foreignField: "_id",
//                 as: "patientData",
//             },
//         },
//         { $unwind: { path: "$patientData", preserveNullAndEmptyArrays: true } },
//         {
//             $lookup: {
//                 from: "doctors",
//                 localField: "senderId",
//                 foreignField: "_id",
//                 as: "doctorData",
//             },
//         },
//         { $unwind: { path: "$doctorData", preserveNullAndEmptyArrays: true } },
//         {
//             $lookup: {
//                 from: "admins",
//                 localField: "senderId",
//                 foreignField: "_id",
//                 as: "adminData",
//             },
//         },
//         { $unwind: { path: "$adminData", preserveNullAndEmptyArrays: true } },
//         {
//             $project: {
//                 id: 1,
//                 ticketId: 1,
//                 message: 1,
//                 mediaMessage: 1,
//                 msgType: 1,
//                 senderType: 1,
//                 createdAt: 1,
//                 senderId: 1,
//                 name: {
//                     $switch: {
//                         branches: [
//                             {
//                                 case: { $eq: ["$senderType", 1] },
//                                 then: { $concat: ["$patientData.firstName", " ", "$patientData.lastName"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 2] },
//                                 then: { $concat: ["$doctorData.firstName", " ", "$doctorData.lastName"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 3] },
//                                 then: { $concat: ["$adminData.name"] }
//                             }
//                         ],
//                         default: "User"
//                     }
//                 },
//                 profileImage: {
//                     $switch: {
//                         branches: [
//                             {
//                                 case: { $eq: ["$senderType", 1] },
//                                 then: { $ifNull: ["$patientData.profileImage", "null"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 2] },
//                                 then: { $ifNull: ["$doctorData.profileImage", "null"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 3] },
//                                 then: { $ifNull: ["$adminData.image", "null"] }
//                             },
//                         ],
//                         default: "null"
//                     }
//                 }
//             },
//         },
//         {
//             $sort: { createdAt: -1 },
//         },
//         {
//             $skip: skip,
//         },
//         {
//             $limit: limit,
//         },
//     ]);
//     const totalDocuments = await SupportChatModel.find(searchQuery).countDocuments();
//     return res.json(await preparePaginationResponse(req, ticketMessages, { page, perPage: limit, total: totalDocuments }))
// }

// async function closeTicket(req: Request, res: Response) {
//     const { ticketId, senderType } = req.query;
//     const findTicket = await SupportTicketModel.findOne({ _id: ticketId });
//     if (!findTicket) {
//         return throwError(AppString.ticket_not_found, 404);
//     }
//     await SupportTicketModel.updateOne(
//         { _id: ticketId },
//         { $set: { status: 0 } },
//         { new: true }
//     );
//     io.to(String(ticketId))?.emit("closeTicket", { ticketId, message: AppString.ticket_is_closed });
//     return res.json(await prepareNormalResponse(req, AppString.ticket_closed))
// }

// async function getDoctorTicketData(req: Request, res: Response) {
//     const { id } = req.params;
//     if (!id) { return throwError(AppString.support_ticket_id_required, 400) }
//     let ticketDetails = await SupportTicketModel.aggregate([
//         {
//             $match: { _id: new mongoose.Types.ObjectId(id as string) }
//         },
//         {
//             $lookup: {
//                 from: "patients",
//                 localField: "userId",
//                 foreignField: "_id",
//                 as: "patientData",
//             },
//         },
//         { $unwind: { path: "$patientData", preserveNullAndEmptyArrays: true } },
//         {
//             $lookup: {
//                 from: "doctors",
//                 localField: "userId",
//                 foreignField: "_id",
//                 as: "doctorData",
//             },
//         },
//         { $unwind: { path: "$doctorData", preserveNullAndEmptyArrays: true } },
//         {
//             $lookup: {
//                 from: "admins",
//                 localField: "userId",
//                 foreignField: "_id",
//                 as: "adminData",
//             },
//         },
//         { $unwind: { path: "$adminData", preserveNullAndEmptyArrays: true } },
//         {
//             $project: {
//                 userId: 1,
//                 ticketId: "$_id",
//                 subject: 1,
//                 message: 1,
//                 mediaMessage: 1,
//                 status: 1,
//                 msgType: 1,
//                 senderType: 1,
//                 createdAt: 1,
//                 ticketNo: 1,
//                 name: {
//                     $switch: {
//                         branches: [
//                             {
//                                 case: { $eq: ["$senderType", 1] },
//                                 then: { $concat: ["$patientData.firstName", " ", "$patientData.lastName"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 2] },
//                                 then: { $concat: ["$doctorData.firstName", " ", "$doctorData.lastName"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 3] },
//                                 then: { $concat: ["$adminData.name"] }
//                             }
//                         ],
//                         default: "User"
//                     }
//                 },
//                 profileImage: {
//                     $switch: {
//                         branches: [
//                             {
//                                 case: { $eq: ["$senderType", 1] },
//                                 then: { $ifNull: ["$patientData.profileImage", "null"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 2] },
//                                 then: { $ifNull: ["$doctorData.profileImage", "null"] }
//                             },
//                             {
//                                 case: { $eq: ["$senderType", 3] },
//                                 then: { $ifNull: ["$adminData.image", "null"] }
//                             },
//                         ],
//                         default: "null"
//                     }
//                 }
//             },
//         },
//     ])
//     if (ticketDetails.length > 0) {
//         return res.json(await prepareSuccessResponse(req, ticketDetails[0]))
//     }
//     return res.json(await prepareSuccessResponse(req, []))
// }

export default {
    // createTicket,
    // listOfTicket,
    // listAdminTicket,
    // sendMessage,
    // chatListMessages,
    // adminChatListMessages,
    // closeTicket,
    // getTicketData,
    // getDoctorTicketData,
}