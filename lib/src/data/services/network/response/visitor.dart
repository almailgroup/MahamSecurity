import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';

import '../../../../core/base/base_entity.dart';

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
base class VisitorRunningScheduleData extends BaseEntity {
  const VisitorRunningScheduleData({this.site, required super.id});

  factory VisitorRunningScheduleData.fromJson(Map<String, dynamic> json) => _$VisitorRunningScheduleDataFromJson(json);

  final SiteData? site;

  @override
  List<Object?> get props => [site, id];

  Map<String, dynamic> toJson() => _$VisitorRunningScheduleDataToJson(this);
}
