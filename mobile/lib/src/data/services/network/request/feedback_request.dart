import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/utils/enum.dart';

part 'feedback_request.g.dart';

@JsonSerializable(includeIfNull: false)
class FeedbackRequest extends Equatable {
  const FeedbackRequest({required this.rating, required this.topic, required this.description, required this.date});

  factory FeedbackRequest.fromJson(Map<String, dynamic> json) => _$FeedbackRequestFromJson(json);

  final FeedbackRating rating;
  final FeedbackTopic topic;
  final String description;
  final String date;

  @override
  List<Object?> get props => [rating, topic, description, date];

  Map<String, dynamic> toJson() => _$FeedbackRequestToJson(this);
}
