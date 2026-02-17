import 'package:json_annotation/json_annotation.dart';

part 'update_attendance_setting_model.g.dart';

@JsonSerializable()
class UpdateAttendanceSettingModel {
  final String? id;
  final String? companyId;
  final int? type;
  final int? days;
  final int? isDeleted;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final CompanyDetailsModel? companyDetails;

  UpdateAttendanceSettingModel({
    this.id,
    this.companyId,
    this.type,
    this.days,
    this.isDeleted,
    this.createdAt,
    this.updatedAt,
    this.companyDetails,
  });

  factory UpdateAttendanceSettingModel.fromJson(Map<String, dynamic> json) =>
      _$UpdateAttendanceSettingModelFromJson(json);

  Map<String, dynamic> toJson() => _$UpdateAttendanceSettingModelToJson(this);
}

@JsonSerializable()
class CompanyDetailsModel {
  final String? name;
  final String? email;

  CompanyDetailsModel({this.name, this.email});

  factory CompanyDetailsModel.fromJson(Map<String, dynamic> json) => _$CompanyDetailsModelFromJson(json);

  Map<String, dynamic> toJson() => _$CompanyDetailsModelToJson(this);
}
