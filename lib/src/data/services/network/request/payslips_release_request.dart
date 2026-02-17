import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'payslips_release_request.g.dart';

@JsonSerializable()
class PayslipsReleaseRequest extends Equatable {
  const PayslipsReleaseRequest({
    required this.guardIds,
    required this.month,
    required this.year,
  });

  factory PayslipsReleaseRequest.fromJson(Map<String, dynamic> json) =>
      _$PayslipsReleaseRequestFromJson(json);

  Map<String, dynamic> toJson() => _$PayslipsReleaseRequestToJson(this);

  final List<String> guardIds;
  final int month;
  final int year;

  @override
  List<Object?> get props => [guardIds, month, year];
}
