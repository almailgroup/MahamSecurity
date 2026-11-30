// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'feedback_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FeedbackRequest _$FeedbackRequestFromJson(Map<String, dynamic> json) =>
    FeedbackRequest(
      rating: $enumDecode(_$FeedbackRatingEnumMap, json['rating']),
      topic: $enumDecode(_$FeedbackTopicEnumMap, json['topic']),
      description: json['description'] as String,
      date: json['date'] as String,
    );

Map<String, dynamic> _$FeedbackRequestToJson(FeedbackRequest instance) =>
    <String, dynamic>{
      'rating': _$FeedbackRatingEnumMap[instance.rating]!,
      'topic': _$FeedbackTopicEnumMap[instance.topic]!,
      'description': instance.description,
      'date': instance.date,
    };

const _$FeedbackRatingEnumMap = {
  FeedbackRating.verySad: 1,
  FeedbackRating.sad: 2,
  FeedbackRating.neutral: 3,
  FeedbackRating.happy: 4,
  FeedbackRating.veryHappy: 5,
};

const _$FeedbackTopicEnumMap = {
  FeedbackTopic.feature: 1,
  FeedbackTopic.suggestion: 2,
  FeedbackTopic.bug: 3,
  FeedbackTopic.other: 4,
};
