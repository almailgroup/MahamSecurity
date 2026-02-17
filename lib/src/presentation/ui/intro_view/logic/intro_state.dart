import 'package:equatable/equatable.dart';

class IntroState extends Equatable {
  final int pageChange;
  final List<IntroModel> introList;
  final bool isSkipped;
  final String? languageName;

  const IntroState({this.pageChange = 0, this.introList = const [], this.isSkipped = false, this.languageName});

  @override
  List<Object?> get props => [pageChange, introList, isSkipped, languageName];

  IntroState copyWith({int? pageChange, List<IntroModel>? introList, bool? isSkipped, String? languageName}) {
    return IntroState(
      pageChange: pageChange ?? this.pageChange,
      introList: introList ?? this.introList,
      isSkipped: isSkipped ?? this.isSkipped,
      languageName: languageName ?? this.languageName,
    );
  }
}

class IntroModel {
  final String bgImage;
  final String title;
  final String subtitle;

  IntroModel({required this.bgImage, required this.title, required this.subtitle});
}
