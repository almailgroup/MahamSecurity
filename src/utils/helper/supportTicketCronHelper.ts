import { User } from "../../models/userModel";

export const getCompanyIdFromTicketCreator = async (creatorUserId: string) => {
    const creator = await User.findOne({ _id: creatorUserId, isDeleted: 0 }).select(
        "companyId userType"
    );
    if (!creator) return null;
    if (creator.companyId) {
        return creator.companyId.toString();
    }
    return creator._id.toString();
};
