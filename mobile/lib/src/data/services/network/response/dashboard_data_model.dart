import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'dashboard_data_model.g.dart';

@JsonSerializable()
class DashboardDataModel extends Equatable {
  final SitesDetails? sites;
  final GuardDetails? guard;
  final bool? isCeoAssigned;

  const DashboardDataModel({this.sites, this.guard, this.isCeoAssigned});

  factory DashboardDataModel.fromJson(Map<String, dynamic> json) => _$DashboardDataModelFromJson(json);

  Map<String, dynamic> toJson() => _$DashboardDataModelToJson(this);

  @override
  List<Object?> get props => [sites, guard, isCeoAssigned];
}

@JsonSerializable()
class GuardDetails extends Equatable {
  final int? totalGuards;
  final int? todayGuards;

  const GuardDetails({this.totalGuards, this.todayGuards});

  factory GuardDetails.fromJson(Map<String, dynamic> json) => _$GuardDetailsFromJson(json);

  Map<String, dynamic> toJson() => _$GuardDetailsToJson(this);

  @override
  List<Object?> get props => [totalGuards, todayGuards];
}

@JsonSerializable()
class SitesDetails extends Equatable {
  final int? totalSites;
  final int? todaySites;

  const SitesDetails({this.totalSites, this.todaySites});

  factory SitesDetails.fromJson(Map<String, dynamic> json) => _$SitesDetailsFromJson(json);

  Map<String, dynamic> toJson() => _$SitesDetailsToJson(this);

  @override
  List<Object?> get props => [totalSites, todaySites];
}
