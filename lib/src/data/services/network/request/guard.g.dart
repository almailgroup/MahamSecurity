// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'guard.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitorRequest _$VisitorRequestFromJson(Map<String, dynamic> json) =>
    VisitorRequest(
      site: json['site'] as String?,
      visitorId: json['visitorId'] as String?,
      name: json['name'] as String?,
      mobile: json['mobile'] as String?,
      checkIn: json['checkIn'] as String?,
      checkOut: json['checkOut'] as String?,
      vehicleNo: json['vehicleNo'] as String?,
      purpose: (json['purpose'] as num?)?.toInt(),
      notes: json['notes'] as String?,
      civilId: json['civilId'] as String?,
      passportNumber: json['passportNumber'] as String?,
    );

Map<String, dynamic> _$VisitorRequestToJson(VisitorRequest instance) =>
    <String, dynamic>{
      'site': ?instance.site,
      'visitorId': ?instance.visitorId,
      'name': ?instance.name,
      'mobile': ?instance.mobile,
      'checkIn': ?instance.checkIn,
      'checkOut': ?instance.checkOut,
      'vehicleNo': ?instance.vehicleNo,
      'purpose': ?instance.purpose,
      'notes': ?instance.notes,
      'civilId': ?instance.civilId,
      'passportNumber': ?instance.passportNumber,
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
      coordinates: (json['coordinates'] as List<dynamic>)
          .map((e) => (e as num).toDouble())
          .toList(),
      qrKey: json['qrKey'] as String,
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
  'coordinates': instance.coordinates,
  'qrKey': instance.qrKey,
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
