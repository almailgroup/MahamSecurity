import { Request, Response } from "express";
import { Country } from "../../models/countriesModel";
import { State } from "../../models/statesModel";
import { City } from "../../models/citiesModel";
import { prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import mongoose from "mongoose";

async function listCountries(req: Request, res: Response) {
  const isAll = parseInt(req.query.isAll as string);
  if (isAll === 1) {
    const countryList = await Country.find({ isActive: 0 }).select("name nationality");
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "common.Countries_retrieved",
      countryList
    );
  }
  if (isAll === 2) {
    const countryList = await Country.find()
      .sort({ name: 1 })
      .select("code name nationality phoneCode isActive deliveryDays");
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "common.Countries_retrieved",
      countryList
    );
  }
  if (isAll === 3) {
    const countryList = await Country.find({ isActive: 0 })
      .sort({ nationality: 1 })
      .select("_id name nationality code");
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "common.Countries_retrieved",
      countryList
    );
  }
  const countries = await Country.find({ isActive: 0 })
    .sort({ name: 1 })
    .select("code name nationality phoneCode isActive deliveryDays");

  if (!countries) {
    return throwError("Countries not found.", StatusCodes.NOT_FOUND);
  }
  return await prepareSuccessResponse(
    StatusCodes.OK,
    req,
    res,
    "common.Countries_retrieved",
    countries
  );
}

async function listStates(req: Request, res: Response) {
  const { country_id } = req.query;
  if (!country_id) {
    return throwError("Country id required.", StatusCodes.BAD_REQUEST);
  }
  const states = await State.find({
    countryId: new mongoose.Types.ObjectId(country_id as string),
    isActive: 0,
  })
    .sort({ name: 1 })
    .select("name isActive countryId");
  if (!states) {
    return throwError("States not found.", StatusCodes.NOT_FOUND);
  }
  return await prepareSuccessResponse(StatusCodes.OK, req, res, "common.States_retrieved", states);
}

async function listCities(req: Request, res: Response) {
  const { state_id } = req.query;
  if (!state_id) {
    return throwError("State id required.", StatusCodes.BAD_REQUEST);
  }
  const cities = await City.find({ stateId: state_id, flag: 1 })
    .sort({ name: 1 })
    .select("name stateCode countryCode latitude longitude flag");
  if (!cities) {
    return throwError("Cities not found.", StatusCodes.NOT_FOUND);
  }
  return await prepareSuccessResponse(StatusCodes.OK, req, res, "common.Cities_retrieved", cities);
}

async function getCountryById(countryId: string) {
  const country = await Country.findById(countryId);
  if (!country) {
    return throwError("common.Country_not_found", StatusCodes.NOT_FOUND);
  }
  return country;
}

async function getStateById(countryId: string, stateId: string) {
  const state = await State.findOne({ _id: stateId, countryId: countryId });
  if (!state) {
    return throwError("common.State_not_found", StatusCodes.NOT_FOUND);
  }
  return state;
}

async function getCityById(countryId: string, stateId: string, cityId: string) {
  const city = await City.findOne({ _id: cityId, stateId: stateId });
  if (!city) {
    return throwError("common.City_not_found", StatusCodes.NOT_FOUND);
  }
  return city;
}

export default {
  listCountries,
  listStates,
  listCities,
  getCountryById,
  getStateById,
  getCityById,
};
