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
    );

Map<String, dynamic> _$VisitorRequestToJson(VisitorRequest instance) =>
    <String, dynamic>{
      if (instance.site case final value?) 'site': value,
      if (instance.visitorId case final value?) 'visitorId': value,
      if (instance.name case final value?) 'name': value,
      if (instance.mobile case final value?) 'mobile': value,
      if (instance.checkIn case final value?) 'checkIn': value,
      if (instance.checkOut case final value?) 'checkOut': value,
      if (instance.vehicleNo case final value?) 'vehicleNo': value,
      if (instance.purpose case final value?) 'purpose': value,
      if (instance.notes case final value?) 'notes': value,
    };

DeleteVisitorRequest _$DeleteVisitorRequestFromJson(
        Map<String, dynamic> json) =>
    DeleteVisitorRequest(
      visitorId: json['visitorId'] as String,
    );

Map<String, dynamic> _$DeleteVisitorRequestToJson(
        DeleteVisitorRequest instance) =>
    <String, dynamic>{
      'visitorId': instance.visitorId,
    };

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
    );

Map<String, dynamic> _$GuardCheckInRequestToJson(
        GuardCheckInRequest instance) =>
    <String, dynamic>{
      if (instance.schedulingId case final value?) 'schedulingId': value,
      if (instance.attendanceId case final value?) 'attendanceId': value,
      'deviceInfo': instance.deviceInfo,
      'address': instance.address,
      if (instance.city case final value?) 'city': value,
      if (instance.state case final value?) 'state': value,
      'country': instance.country,
      'street': instance.street,
      'zipcode': instance.zipcode,
      'coordinates': instance.coordinates,
    };

GuardAttendanceRequest _$GuardAttendanceRequestFromJson(
        Map<String, dynamic> json) =>
    GuardAttendanceRequest(
      fromDate: json['fromDate'] as String?,
      toDate: json['toDate'] as String?,
      attendanceId: json['attendanceId'] as String?,
    );

Map<String, dynamic> _$GuardAttendanceRequestToJson(
        GuardAttendanceRequest instance) =>
    <String, dynamic>{
      if (instance.fromDate case final value?) 'fromDate': value,
      if (instance.toDate case final value?) 'toDate': value,
      if (instance.attendanceId case final value?) 'attendanceId': value,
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
      if (instance.toDate case final value?) 'toDate': value,
      if (instance.fromDate case final value?) 'fromDate': value,
    };
