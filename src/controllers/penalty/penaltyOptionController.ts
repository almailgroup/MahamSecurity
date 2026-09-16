import { Request, Response } from "express";
import { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { PenaltyOption } from "../../models/penaltyOptionModel";
import { throwError } from "../../utils/handler/errorHandler";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import {
  multiLangTitleSearchFilter,
  normalizeMultiLangTitle,
} from "../../utils/helper/multiLangTitleHelper";

/** Default list from MAHAM Final Document — Penalty Option (amounts in KD). */
const DEFAULT_OPTIONS = [
  {
    title: {
      en: "Absence without prior permission",
      ar: "الغياب بدون إذن مسبق",
      hi: "बिना पूर्व अनुमति के अनुपस्थिति",
      ur: "بغیر پیشگی اجازت کے غیر حاضری",
    },
    amount: 15,
  },
  {
    title: {
      en: "Security guard late for work",
      ar: "تأخير فرد الأمن عن موعد الدوام",
      hi: "सुरक्षा गार्ड का काम पर देर से आना",
      ur: "سیکیورٹی گارڈ کا کام پر دیر سے آنا",
    },
    amount: 10,
  },
  {
    title: {
      en: "The company's uniform is not clean",
      ar: "عدم نظافة الزى الرسمي للشركة",
      hi: "कंपनी की यूनिफॉर्म साफ नहीं है",
      ur: "کمپنی کی یونیفارم صاف نہیں ہے",
    },
    amount: 5,
  },
  {
    title: {
      en: "Not wearing the company uniform",
      ar: "عدم إرتداء الزى الموحد للشركة",
      hi: "कंपनी की यूनिफॉर्म न पहनना",
      ur: "کمپنی کی یونیفارم نہ پہننا",
    },
    amount: 15,
  },
  {
    title: {
      en: "Lack of personal hygiene",
      ar: "عدم النظافة الشخصية للفرد",
      hi: "व्यक्तिगत स्वच्छता की कमी",
      ur: "ذاتی صفائی کی کمی",
    },
    amount: 10,
  },
  {
    title: {
      en: "Eating in an area not designated for that purpose on the site",
      ar: "تناول الطعام في المكان الغير مخصص له بالموقع",
      hi: "साइट पर निर्धारित स्थान के अलावा खाना खाना",
      ur: "سائٹ پر غیر مخصوص جگہ پر کھانا کھانا",
    },
    amount: 10,
  },
  {
    title: {
      en: "Not wearing work ID",
      ar: "عدم إرتداء هوية العمل",
      hi: "कार्य पहचान पत्र न पहनना",
      ur: "ورک آئی ڈی نہ پہننا",
    },
    amount: 5,
  },
  {
    title: {
      en: "Failure to carry out the supervisor's work orders",
      ar: "عدم تنفيذ أوامر المشرف بالعمل",
      hi: "सुपरवाइजर के कार्य आदेशों का पालन न करना",
      ur: "سپروائزر کے کام کے احکامات پر عمل نہ کرنا",
    },
    amount: 10,
  },
  {
    title: {
      en: "Sleeping during working hours",
      ar: "النوم أثناء فترة الدوام",
      hi: "कार्य अवधि के दौरान सोना",
      ur: "کام کے اوقات میں سونا",
    },
    amount: 15,
  },
  {
    title: {
      en: "Gathering or assembling during working hours",
      ar: "التجمع أو التجمهر أثناء الدوام",
      hi: "कार्य अवधि के दौरान जमावड़ा या एकत्र होना",
      ur: "کام کے اوقات میں جمع ہونا یا مجمع بنانا",
    },
    amount: 50,
  },
  {
    title: {
      en: "Fight between individuals during working hours at the site",
      ar: "مشاجرة الأفراد أثناء فترة الدوام بالموقع",
      hi: "साइट पर कार्य अवधि के दौरान व्यक्तियों के बीच झगड़ा",
      ur: "سائٹ پر کام کے اوقات میں افراد کے درمیان جھگڑا",
    },
    amount: 50,
  },
  {
    title: {
      en: "Proving theft cases against the security guard",
      ar: "إثبات حالات السرقة علي فرد الأمن",
      hi: "सुरक्षा गार्ड के विरुद्ध चोरी के मामलों का सिद्ध होना",
      ur: "سیکیورٹی گارڈ کے خلاف چوری کے کیسز ثابت ہونا",
    },
    amount: 250,
  },
  {
    title: {
      en: "Misuse of wireless communication devices",
      ar: "سوء استعمال أجهزة الاتصال اللاسلكية",
      hi: "वायरलेस संचार उपकरणों का दुरुपयोग",
      ur: "وائرلیس مواصلاتی آلات کا غلط استعمال",
    },
    amount: 20,
  },
  {
    title: {
      en: "Using the phone during working hours",
      ar: "استخدام الهاتف أثناء أوقات العمل",
      hi: "कार्य अवधि के दौरान फोन का उपयोग",
      ur: "کام کے اوقات میں فون کا استعمال",
    },
    amount: 10,
  },
  {
    title: {
      en: "Leaving the workplace",
      ar: "ترك مكان العمل",
      hi: "कार्यस्थल छोड़ना",
      ur: "کام کی جگہ چھوڑنا",
    },
    amount: 15,
  },
  {
    title: {
      en: "Speaking inappropriately to the supervisor or site administration",
      ar: "التحدث بأسلوب غير لائق مع المشرف او إدارة الموقع",
      hi: "सुपरवाइजर या साइट प्रशासन से अनुचित बात करना",
      ur: "سپروائزر یا سائٹ انتظامیہ سے نامناسب انداز میں بات کرنا",
    },
    amount: 30,
  },
  {
    title: {
      en: "Smoking while working in undesignated areas",
      ar: "التدخين أثناء العمل في غير الأماكن المخصصة",
      hi: "निर्धारित स्थानों के अलावा काम करते समय धूम्रपान",
      ur: "غیر مخصوص جگہوں پر کام کے دوران سگریٹ نوشی",
    },
    amount: 10,
  },
  {
    title: {
      en: "Tampering with attendance and departure records",
      ar: "التلاعب في كشف الحضور والإنصراف",
      hi: "उपस्थिति और प्रस्थान रिकॉर्ड में हेराफेरी",
      ur: "حاضری اور روانگی ریکارڈ میں چھیڑچھاڑ",
    },
    amount: 100,
  },
  {
    title: {
      en: "Failure to comply with security and safety procedures",
      ar: "عدم الالتزام بإجراءات الأمن والسلامة",
      hi: "सुरक्षा और सुरक्षा प्रक्रियाओं का पालन न करना",
      ur: "سیکیورٹی اور سیفٹی طریقہ کار پر عمل نہ کرنا",
    },
    amount: 25,
  },
  {
    title: {
      en: "Failure to report the receipt of deposits on the site at the same time",
      ar: "عدم الإبلاغ في حاله الحصول على أمانات بالموقع في نفس الوقت",
      hi: "साइट पर अमानत प्राप्त होने की तुरंत रिपोर्ट न करना",
      ur: "سائٹ پر امانات ملنے کی فوری اطلاع نہ دینا",
    },
    amount: 25,
  },
  {
    title: {
      en: "Failure to notify the company in the event of any incident at the site",
      ar: "عدم إبلاغ الشركة في حالة وقوع أي حادثة بالموقع",
      hi: "साइट पर किसी घटना की कंपनी को सूचना न देना",
      ur: "سائٹ پر کسی واقعے کی کمپنی کو اطلاع نہ دینا",
    },
    amount: 50,
  },
  {
    title: {
      en: "Lack of cleanliness in the accommodation for each individual",
      ar: "عدم نظافة السكن عن كل فرد",
      hi: "प्रत्येक व्यक्ति के आवास में सफाई की कमी",
      ur: "ہر فرد کی رہائش میں صفائی کی کمی",
    },
    amount: 10,
  },
  {
    title: {
      en: "A fight broke out among the security personnel at the residence",
      ar: "مشاجرة أفراد الأمن بالسكن فيما بينهم",
      hi: "आवास पर सुरक्षा कर्मियों के बीच झगड़ा",
      ur: "رہائش گاہ پر سیکیورٹی اہلکاروں کے درمیان جھگڑا",
    },
    amount: 50,
  },
  {
    title: {
      en: "Disturbing colleagues inside company vehicles during transport",
      ar: "إزعاج الزملاء داخل مركبات الشركة أثناء النقل",
      hi: "परिवहन के दौरान कंपनी के वाहनों में सहयोगियों को परेशान करना",
      ur: "نقل و حمل کے دوران کمپنی کی گاڑیوں میں ساتھیوں کو تنگ کرنا",
    },
    amount: 10,
  },
  {
    title: {
      en: "Smoking inside company vehicles",
      ar: "التدخين داخل مركبات الشركة",
      hi: "कंपनी के वाहनों के अंदर धूम्रपान",
      ur: "کمپنی کی گاڑیوں کے اندر سگریٹ نوشی",
    },
    amount: 20,
  },
  {
    title: {
      en: "Damage to any part of the company's vehicles",
      ar: "إتلاف أي جزء من مركبات الشركة",
      hi: "कंपनी के वाहनों के किसी भी हिस्से को नुकसान",
      ur: "کمپنی کی گاڑیوں کے کسی حصے کو نقصان پہنچانا",
    },
    amount: 50,
  },
  {
    title: {
      en: "Damaging any part of the company housing",
      ar: "إتلاف أي جزء من في سكن الشركة",
      hi: "कंपनी आवास के किसी भी हिस्से को नुकसान पहुंचाना",
      ur: "کمپنی رہائش کے کسی حصے کو نقصان پہنچانا",
    },
    amount: 50,
  },
  {
    title: {
      en: "Eating in company vehicles",
      ar: "الأكل في مركبات الشركة",
      hi: "कंपनी के वाहनों में खाना",
      ur: "کمپنی کی گاڑیوں میں کھانا کھانا",
    },
    amount: 20,
  },
  {
    title: {
      en: "Disturbing roommates",
      ar: "إزعاج الزملاء في السكن",
      hi: "रूममेट्स को परेशान करना",
      ur: "روم میٹس کو تنگ کرنا",
    },
    amount: 20,
  },
  {
    title: {
      en: "Failure to follow the instructions of the housing supervisor",
      ar: "عدم إتباع تعليمات مشرف السكن",
      hi: "आवास सुपरवाइजर के निर्देशों का पालन न करना",
      ur: "رہائش سپروائزر کی ہدایات پر عمل نہ کرنا",
    },
    amount: 30,
  },
  {
    title: {
      en: "Contacting the site administration and transferring information from the company",
      ar: "التواصل مع إدارة الموقع ونقل معلومات من الشركة",
      hi: "साइट प्रशासन से संपर्क कर कंपनी की जानकारी स्थानांतरित करना",
      ur: "سائٹ انتظامیہ سے رابطہ کر کے کمپنی کی معلومات منتقل کرنا",
    },
    amount: 100,
  },
  {
    title: {
      en: "Requesting any personal requests from the site administration",
      ar: "الطلب من إدارة الموقع أي طلبات شخصية",
      hi: "साइट प्रशासन से कोई व्यक्तिगत अनुरोध करना",
      ur: "سائٹ انتظامیہ سے کوئی ذاتی درخواست کرنا",
    },
    amount: 100,
  },
  {
    title: {
      en: "Failure to adhere to the etiquette of dialogue with website visitors",
      ar: "عدم الإلتزام بأداب الحوار مع زوار الموقع",
      hi: "साइट आगंतुकों से बातचीत के शिष्टाचार का पालन न करना",
      ur: "سائٹ کے زائرین سے بات چیت کے آداب پر عمل نہ کرنا",
    },
    amount: 30,
  },
  {
    title: {
      en: "Interfering in matters outside your job description",
      ar: "التدخل في أمور خارج إختصاص عملك",
      hi: "अपने कार्य विवरण से बाहर के मामलों में हस्तक्षेप",
      ur: "اپنے عہدے کے دائرہ کار سے باہر کے معاملات میں مداخلت",
    },
    amount: 20,
  },
  {
    title: {
      en: "Violating public rules, morals, customs and traditions",
      ar: "مخالفة القواعد والأداب العامة والعادات والتقاليد",
      hi: "सार्वजनिक नियम, नैतिकता, रीति-रिवाज और परंपराओं का उल्लंघन",
      ur: "عوامی قواعد، اخلاق، رسوم و رواج اور روایات کی خلاف ورزی",
    },
    amount: 20,
  },
  {
    title: {
      en: "Others",
      ar: "أخرى",
      hi: "अन्य",
      ur: "دیگر",
    },
    amount: null as number | null,
  },
];

const LEGACY_DEFAULT_TITLES = [
  "Late Arrival",
  "Uniform Violation",
  "Misconduct",
  "Other",
];

async function migrateLegacyTitles() {
  await PenaltyOption.collection.updateMany({ title: { $type: "string" } }, [
    {
      $set: {
        title: {
          en: "$title",
          hi: "$title",
          ar: "$title",
          ur: "$title",
        },
      },
    },
  ]);
}

async function removeLegacyDefaultOptions() {
  await PenaltyOption.deleteMany({
    $or: LEGACY_DEFAULT_TITLES.map((title) => ({
      "title.en": {
        $regex: `^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        $options: "i",
      },
    })),
  });
}

async function seedDefaultOptions() {
  await migrateLegacyTitles();
  await removeLegacyDefaultOptions();

  // "Others" has no preset amount — user enters it when issuing
  await PenaltyOption.updateMany(
    {
      "title.en": { $regex: /^others$/i },
      amount: { $ne: null },
    },
    { $set: { amount: null } }
  );

  for (const option of DEFAULT_OPTIONS) {
    const exists = await PenaltyOption.exists({
      "title.en": {
        $regex: `^${option.title.en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        $options: "i",
      },
    });
    if (exists) continue;

    await PenaltyOption.create({
      title: option.title,
      amount: option.amount,
      isActive: 1,
    });
  }
}

export const createPenaltyOption = async (req: Request, res: Response) => {
  try {
    const { title, amount } = req.body;

    await PenaltyOption.create({
      title: normalizeMultiLangTitle(title),
      amount: amount === "" || amount === null || amount === undefined ? null : Number(amount),
    });

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "penalty_option.created");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const getPenaltyOptions = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = req.query.search as string;
    const isActive = req.query.isActive as string;

    await seedDefaultOptions();

    const query: any = {};

    if (search) {
      Object.assign(query, multiLangTitleSearchFilter(search));
    }

    if (isActive === "1" || isActive === "2") {
      query.isActive = Number(isActive);
    }

    const [rows, total] = await Promise.all([
      PenaltyOption.find(query)
        .select("title amount isActive")
        .skip(skip)
        .limit(limit || 0)
        .sort({ amount: 1, "title.en": 1 })
        .collation({ locale: "en", strength: 2 }),
      PenaltyOption.countDocuments(query),
    ]);

    return await preparePaginationResponse(StatusCodes.OK, req, res, rows, {
      total,
      page: page || 1,
      limit: limit || total,
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const getActivePenaltyOptions = async (req: Request, res: Response) => {
  try {
    await seedDefaultOptions();

    const rows = await PenaltyOption.find({ isActive: 1 })
      .select("title amount")
      .sort({ amount: 1, "title.en": 1 })
      .collation({ locale: "en", strength: 2 })
      .lean();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "penalty_option.list_retrieved",
      rows
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const updatePenaltyOption = async (req: Request, res: Response) => {
  try {
    const { _id, title, amount } = req.body;

    const option = await PenaltyOption.findById(_id);
    if (!option) {
      return throwError("penalty_option.not_found", StatusCodes.NOT_FOUND);
    }

    option.title = normalizeMultiLangTitle(title);
    option.amount =
      amount === "" || amount === null || amount === undefined ? null : Number(amount);
    await option.save();

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "penalty_option.updated");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const togglePenaltyOptionStatus = async (req: Request, res: Response) => {
  try {
    const optionId = req.query.optionId as string;

    if (!optionId || !Types.ObjectId.isValid(optionId)) {
      return throwError("penalty_option.id_invalid", StatusCodes.BAD_REQUEST);
    }

    const option = await PenaltyOption.findById(optionId);
    if (!option) {
      return throwError("penalty_option.not_found", StatusCodes.NOT_FOUND);
    }

    option.isActive = option.isActive === 1 ? 2 : 1;
    await option.save();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      option.isActive === 1 ? "penalty_option.activated" : "penalty_option.deactivated"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  createPenaltyOption,
  getPenaltyOptions,
  getActivePenaltyOptions,
  updatePenaltyOption,
  togglePenaltyOptionStatus,
};
