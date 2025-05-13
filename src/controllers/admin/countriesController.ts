// import { Request, Response } from "express";
// import { Country } from "../../models/countriesModel";
// import { State } from "../../models/statesModel";
// import { City } from "../../models/citiesModel";
// import { AppString } from "../../utils/common/AppString";
// import { throwError } from "../../utils/common";
// import countryData from "../../../Imedica.countries.json";
// import stateData from "../../../Imedica.states.json";
// import fs from "fs";
// import path from "path";
// import { prepareSuccessResponse } from "../../utils/handler/responseHandler";
// const filePath = path.resolve(__dirname, "../../../Imedica.cities.json");

// async function addCountryStateCity(req: Request, res: Response) {
//   try {
//     // Insert countries
//     const countryMap = new Map();
//     const countryPromises = (countryData as any[]).map(async (country) => {
//       const newCountry = new Country({
//         code: country.code,
//         name: country.name,
//         phoneCode: Number(country.phonecode),
//         deliveryDays : country.deliveryDays,
//         isActive: country.is_active === "1",
//       });
//       const savedCountry = await newCountry.save();
//       countryMap.set(country.id, savedCountry._id);
//     });
//     await Promise.all(countryPromises);

//     // Insert states
//     const stateMap = new Map();
//     const statePromises = (stateData as any[]).map(async (state) => {
//       const countryId = countryMap.get(state.countryId);
//       if (countryId) {
//         const newState = new State({
//           name: state.name,
//           countryId: countryId,
//           isActive: state.is_active === "1",
//         });
//         const savedState = await newState.save();
//         stateMap.set(state.id, savedState._id);
//       }
//     });
//     await Promise.all(statePromises);

//     // Insert cities
//     const cityPromise = new Promise((resolve, reject) => {
//       fs.readFile(filePath, async (err, data: any) => {
//         if (err) {
//           console.log(err);
//           reject(err);
//           return;
//         }
//         const cityData = JSON.parse(data);
//         console.log(cityData.length);

//         let skip = 0;
//         while (skip < cityData.length) {
//           const cities = cityData.slice(skip, skip + 1000).map((city: any) => {
//             const countryId = countryMap.get(city.countryId);
//             const stateId = stateMap.get(city.stateId);
//             console.log(`${city.name} -> ${countryId} -> ${stateId}`);

//             return {
//               name: city.name,
//               stateId: stateId,
//               stateCode: city.state_code,
//               countryId: countryId,
//               countryCode: city.country_code,
//               latitude: parseFloat(city.latitude),
//               longitude: parseFloat(city.longitude),
//               flag: parseInt(city.flag),
//             };
//           });
//           console.log(cities.length);
//           await City.create(cities);
//           skip = skip + 1000;
//         }
//         resolve(true);
//       });
//     });
//     await cityPromise;
//     return await prepareSuccessResponse(200, req, res);
//   } catch (error: any) {
//     return throwError(error.message, 400);
//   }
// }

// export default {
//   addCountryStateCity,
// };
