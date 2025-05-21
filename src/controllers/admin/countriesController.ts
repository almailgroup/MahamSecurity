import { Request, Response } from "express";
import { Country } from "../../models/countriesModel";
import { State } from "../../models/statesModel";
import { City } from "../../models/citiesModel";
import countryData from "../../../Imedica.countries.json";
import stateData from "../../../Imedica.states.json";
import fs from "fs";
import path from "path";
import { prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { Types } from "mongoose";

const filePath = path.resolve(__dirname, "../../../Imedica.cities.json");

async function addCountryStateCity(req: Request, res: Response) {
  try {
    await Country.deleteMany({})
    await State.deleteMany({})
    await City.deleteMany({})

    // Insert countries
    const countryMap = new Map();
    const countryPromises = (countryData as any[]).map(async (country) => {
      const newCountry = new Country({
        _id: new Types.ObjectId(country?._id?.$oid),
        code: country.code,
        name: country.name,
        phoneCode: Number(country.phonecode),
        deliveryDays: country.deliveryDays,
        isActive: country.is_active === "1",
      });
      const savedCountry = await newCountry.save();
      // Store both the original ID and the MongoDB ID
      countryMap.set(country?._id?.$oid, savedCountry._id);
    });
    await Promise.all(countryPromises);

    // Insert states
    const stateMap = new Map();
    const statePromises = (stateData as any[]).map(async (state) => {
      console.log("countryId:::::::::::", state?.country_id?.$oid);
      const countryId = countryMap.get(state?.country_id?.$oid);
      console.log("countryId:::::::::::", countryId);
      
      if (countryId) {
        const newState = new State({
          _id: new Types.ObjectId(state?._id?.$oid),
          name: state.name,
          countryId: countryId,
          isActive: state.is_active === "1",
        });
        const savedState = await newState.save();
        // Store both the original ID and the MongoDB ID
        stateMap.set(state?._id?.$oid, savedState._id);
      }
    });
    await Promise.all(statePromises);

    // Insert cities
    const cityPromise = new Promise((resolve, reject) => {
      fs.readFile(filePath, async (err, data: any) => {
        if (err) {
          console.log(err);
          reject(err);
          return;
        }
        const cityData = JSON.parse(data);
        console.log(cityData.length);

        let skip = 0;
        while (skip < cityData.length) {
          const cities = cityData.slice(skip, skip + 1000).map((city: any) => {
            const countryId = countryMap.get(city?.country_id?.$oid);
            const stateId = stateMap.get(city?.state_id?.$oid);
            console.log(`${city.name} -> ${countryId} -> ${stateId}`);

            return {
              _id: new Types.ObjectId(city?._id?.$oid),
              name: city.name,
              stateId: stateId,
              stateCode: city.state_code,
              countryId: countryId,
              countryCode: city.country_code,
              latitude: parseFloat(city.latitude),
              longitude: parseFloat(city.longitude),
              flag: parseInt(city.flag),
            };
          });
          console.log(cities.length);
          await City.create(cities);
          skip = skip + 1000;
        }
        resolve(true);
      });
    });
    await cityPromise;
    return await prepareSuccessResponse(200, req, res);
  } catch (error: any) {
    console.error('Error in addCountryStateCity:', error);
    return throwError(error.message, 400);
  }
}

export default {
  addCountryStateCity,
};
