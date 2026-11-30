import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';

part 'visitor.g.dart';

@JsonSerializable()
class VisitorRunningScheduleResponse extends Equatable {
  const VisitorRunningScheduleResponse({this.data});

  factory VisitorRunningScheduleResponse.fromJson(Map<String, dynamic> json) =>
      _$VisitorRunningScheduleResponseFromJson(json);

  final VisitorRunningScheduleData? data;

  @override
  List<Object?> get props => [data];

  Map<String, dynamic> toJson() => _$VisitorRunningScheduleResponseToJson(this);
}

@JsonSerializable()
base class VisitorRunningScheduleData extends Equatable {
  const VisitorRunningScheduleData({this.site, this.id, this.fromDate, this.toDate});

  factory VisitorRunningScheduleData.fromJson(Map<String, dynamic> json) => _$VisitorRunningScheduleDataFromJson(json);
  @JsonKey(name: '_id')
  final String? id;
  final SiteData? site;
  final DateTime? fromDate;
  final DateTime? toDate;

  @override
  List<Object?> get props => [site, id, fromDate, toDate];

  Map<String, dynamic> toJson() => _$VisitorRunningScheduleDataToJson(this);
}
