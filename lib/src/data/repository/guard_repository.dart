import 'dart:async';

import 'package:cross_file/cross_file.dart';
import 'package:cross_file/cross_file.dart';
import 'package:dio/dio.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:http_parser/http_parser.dart';
import 'package:http_parser/http_parser.dart';
import 'package:injectable/injectable.dart';
import 'package:mime/mime.dart' as mime;
import 'package:mime/mime.dart' as mime;
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_model.dart';
import 'package:security_saas/src/utils/log.dart';

import '../services/network/request/user.dart';

final class GuardRepository extends BaseRepository {
  GuardRepository({
    required LocalStorageService localStorageService,
    required ApiClientService apiClientService,
    required FirebaseService firebaseService,
  }) : _localStorageService = localStorageService,
        _apiClientService = apiClientService,
        _firebaseService = firebaseService;
  final LocalStorageService _localStorageService;
  final ApiClientService _apiClientService;
  final FirebaseService _firebaseService;

  Future<bool> addGuard({
    required String name,
    required String email,
    required String mobile,
    required String password,
    required String gender,
    required String dateOfBirth,
    required String height,
    required String weight,
    required String language,
    required String guardType,
    required String joinDate,
    required String street,
    required String city,
    required String state,
    required String country,
    required String zipcode,
    required String address,
    required String countryId,
    required String stateID,
    required String cityId,
    required List<double> coordinates,
    required String notes,
    required List<GuardDocument> guardDocument,
  }) async {
    try {
      await _apiClientService.addGuard(
        GuardData(
          name: name,
          email: email,
          mobile: mobile,
          password: password,
          gender: gender,
          dateOfBirth: dateOfBirth,
          height: height,
          weight: weight,
          language: language,
          guardType: guardType,
          joinDate: joinDate,
          street: street,
          city: city,
          state: state,
          country: country,
          zipcode: zipcode,
          countryId: countryId,
          stateId: stateID,
          cityId: cityId,
          notes: notes,
          coordinates: coordinates,
          address: address,
          guardDocument: guardDocument,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }





}
