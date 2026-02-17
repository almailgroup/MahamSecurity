import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'legal_data_request.g.dart';

@JsonSerializable(includeIfNull: false)
class LegalDataRequest extends Equatable {
  const LegalDataRequest({required this.type, this.description, this.lang});

  factory LegalDataRequest.fromJson(Map<String, dynamic> json) => _$LegalDataRequestFromJson(json);

  final int type;
  final String? description;
  final String? lang;

  @override
  List<Object?> get props => [type, description, lang];

  Map<String, dynamic> toJson() => _$LegalDataRequestToJson(this);
}
