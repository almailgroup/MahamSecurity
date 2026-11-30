import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'holiday_response.g.dart';

@JsonSerializable()
base class HolidayResponseData extends Equatable {
  const HolidayResponseData({this.id, this.title, this.moduleType, this.unavailableDates, this.date});

  @JsonKey(name: '_id')
  final String? id;
  final String? moduleType;
  final String? title;
  final DateTime? date;
  final List<DateTime>? unavailableDates;

  @override
  List<Object?> get props => [id, moduleType, title, date];

  Map<String, dynamic> toJson() => _$HolidayResponseDataToJson(this);

  factory HolidayResponseData.fromJson(Map<String, dynamic> json) => _$HolidayResponseDataFromJson(json);
}
