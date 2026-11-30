import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';

part 'payroll_history_model.g.dart';

@JsonSerializable()
final class PayrollHistoryModel extends BaseEntity {
  PayrollHistoryModel({required super.id, required this.date});

  final String date;

  @override
  List<Object> get props => [date];

  factory PayrollHistoryModel.fromJson(Map<String, dynamic> json) => _$PayrollHistoryModelFromJson(json);

  Map<String, dynamic> toJson() => _$PayrollHistoryModelToJson(this);
}
