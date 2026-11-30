import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'holiday.g.dart';

@JsonSerializable(includeIfNull: false)
base class HolidayRequest extends Equatable {
  const HolidayRequest({this.title, this.date,  this.removeHolidays,this.holidays});

  final String? title;
  final String? date;
  final List<String>? removeHolidays;
  final List<HolidayRequest>? holidays;

  @override
  List<Object?> get props => [title, date,  removeHolidays,holidays];

  Map<String, dynamic> toJson() => _$HolidayRequestToJson(this);

  factory HolidayRequest.fromJson(Map<String, dynamic> json) => _$HolidayRequestFromJson(json);
}
