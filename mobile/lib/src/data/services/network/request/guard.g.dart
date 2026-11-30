// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'guard.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitorFileData _$VisitorFileDataFromJson(Map<String, dynamic> json) =>
    VisitorFileData(
      fileUrl: json['fileUrl'] as String,
      fileType: json['fileType'] as String,
      fileSize: (json['fileSize'] as num).toInt(),
      name: json['name'] as String?,
      thumbnail: json['thumbnail'] as String?,
    );

Map<String, dynamic> _$VisitorFileDataToJson(VisitorFileData instance) =>
    <String, dynamic>{
      'fileUrl': instance.fileUrl,
      'fileType': instance.fileType,
      'fileSize': instance.fileSize,
      'name': ?instance.name,
      'thumbnail': ?instance.thumbnail,
    };

VehicleEntry _$VehicleEntryFromJson(Map<String, dynamic> json) => VehicleEntry(
  vehicleNo: json['vehicleNo'] as String,
  vehicleImage: json['vehicleImage'] == null
      ? null
      : VisitorFileData.fromJson(json['vehicleImage'] as Map<String, dynamic>),
  id: json['_id'] as String?,
);

Map<String, dynamic> _$VehicleEntryToJson(VehicleEntry instance) =>
    <String, dynamic>{
      '_id': ?instance.id,
      'vehicleNo': instance.vehicleNo,
      'vehicleImage': ?instance.vehicleImage,
    };

VisitorRequest _$VisitorRequestFromJson(Map<String, dynamic> json) =>
    VisitorRequest(
      site: json['site'] as String?,
      visitorId: json['visitorId'] as String?,
      name: json['name'] as String?,
      mobile: json['mobile'] as String?,
      email: json['email'] as String?,
      checkIn: json['checkIn'] as String?,
      checkOut: json['checkOut'] as String?,
      vehicleNo: json['vehicleNo'] as String?,
      purpose: (json['purpose'] as num?)?.toInt(),
      reason: json['reason'] as String?,
      notes: json['notes'] as String?,
      civilId: json['civilId'] as String?,
      passportNumber: json['passportNumber'] as String?,
      hasVehicle: json['hasVehicle'] as bool?,
      vehicles: (json['vehicles'] as List<dynamic>?)
          ?.map((e) => VehicleEntry.fromJson(e as Map<String, dynamic>))
          .toList(),
      documentImage: (json['documentImage'] as List<dynamic>?)
          ?.map((e) => VisitorFileData.fromJson(e as Map<String, dynamic>))
          .toList(),
      removeVehicles: (json['removeVehicles'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      passportImages: (json['passportImages'] as List<dynamic>?)
          ?.map((e) => VisitorFileData.fromJson(e as Map<String, dynamic>))
          .toList(),
      civilIdImages: (json['civilIdImages'] as List<dynamic>?)
          ?.map((e) => VisitorFileData.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$VisitorRequestToJson(VisitorRequest instance) =>
    <String, dynamic>{
      'site': ?instance.site,
      'visitorId': ?instance.visitorId,
      'name': ?instance.name,
      'mobile': ?instance.mobile,
      'email': ?instance.email,
      'checkIn': ?instance.checkIn,
      'checkOut': ?instance.checkOut,
      'vehicleNo': ?instance.vehicleNo,
      'purpose': ?instance.purpose,
      'reason': ?instance.reason,
      'notes': ?instance.notes,
      'civilId': ?instance.civilId,
      'passportNumber': ?instance.passportNumber,
      'hasVehicle': ?instance.hasVehicle,
      'vehicles': ?instance.vehicles,
      'documentImage': ?instance.documentImage,
      'removeVehicles': ?instance.removeVehicles,
      'passportImages': ?instance.passportImages,
      'civilIdImages': ?instance.civilIdImages,
    };

VisitorScanRequest _$VisitorScanRequestFromJson(Map<String, dynamic> json) =>
    VisitorScanRequest(
      visitorId: json['visitorId'] as String,
      location: json['location'] as String,
    );

Map<String, dynamic> _$VisitorScanRequestToJson(VisitorScanRequest instance) =>
    <String, dynamic>{
      'visitorId': instance.visitorId,
      'location': instance.location,
    };

DeleteVisitorRequest _$DeleteVisitorRequestFromJson(
  Map<String, dynamic> json,
) => DeleteVisitorRequest(visitorId: json['visitorId'] as String);

Map<String, dynamic> _$DeleteVisitorRequestToJson(
  DeleteVisitorRequest instance,
) => <String, dynamic>{'visitorId': instance.visitorId};

GuardCheckInRequest _$GuardCheckInRequestFromJson(Map<String, dynamic> json) =>
    GuardCheckInRequest(
      schedulingId: json['schedulingId'] as String?,
      attendanceId: json['attendanceId'] as String?,
      deviceInfo: json['deviceInfo'] as String,
      address: json['address'] as String,
      city: json['city'] as String?,
      state: json['state'] as String?,
      country: json['country'] as String,
      street: json['street'] as String,
      zipcode: json['zipcode'] as String,
      checkInImage: json['checkInImage'] as String?,
      checkOutImage: json['checkOutImage'] as String?,
      latitude: (json['latitude'] as num?)?.toDouble(),
      longitude: (json['longitude'] as num?)?.toDouble(),
      coordinates: (json['coordinates'] as List<dynamic>)
          .map((e) => (e as num).toDouble())
          .toList(),
      qrKey: json['qrKey'] as String?,
    );

Map<String, dynamic> _$GuardCheckInRequestToJson(
  GuardCheckInRequest instance,
) => <String, dynamic>{
  'schedulingId': ?instance.schedulingId,
  'attendanceId': ?instance.attendanceId,
  'deviceInfo': instance.deviceInfo,
  'address': instance.address,
  'city': ?instance.city,
  'state': ?instance.state,
  'country': instance.country,
  'street': instance.street,
  'zipcode': instance.zipcode,
  'checkInImage': ?instance.checkInImage,
  'checkOutImage': ?instance.checkOutImage,
  'latitude': ?instance.latitude,
  'longitude': ?instance.longitude,
  'coordinates': instance.coordinates,
  'qrKey': ?instance.qrKey,
};

GuardAttendanceRequest _$GuardAttendanceRequestFromJson(
  Map<String, dynamic> json,
) => GuardAttendanceRequest(
  fromDate: json['fromDate'] as String?,
  toDate: json['toDate'] as String?,
  attendanceId: json['attendanceId'] as String?,
);

Map<String, dynamic> _$GuardAttendanceRequestToJson(
  GuardAttendanceRequest instance,
) => <String, dynamic>{
  'fromDate': ?instance.fromDate,
  'toDate': ?instance.toDate,
  'attendanceId': ?instance.attendanceId,
};

GuardShiftRequest _$GuardShiftRequestFromJson(Map<String, dynamic> json) =>
    GuardShiftRequest(
      page: (json['page'] as num).toInt(),
      limit: (json['limit'] as num?)?.toInt() ?? AppConstants.pageSize,
      toDate: json['toDate'] as String?,
      fromDate: json['fromDate'] as String?,
    );

Map<String, dynamic> _$GuardShiftRequestToJson(GuardShiftRequest instance) =>
    <String, dynamic>{
      'page': instance.page,
      'limit': instance.limit,
      'toDate': ?instance.toDate,
      'fromDate': ?instance.fromDate,
    };
