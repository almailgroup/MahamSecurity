import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/ui/common/list/logic/list_screen_event.dart';
import 'package:security_saas/src/presentation/ui/common/list/logic/list_screen_state.dart';

base class CommonListBloc extends BaseBloc<CommonListEvent, CommonListState> {
  CommonListBloc() : super(const CommonListState()) {
    on<InitializeList>(_onInit);
    on<SearchTextChanged>(_onSearch);
    on<SelectItem>(_onSelect);
  }

  void _onInit(InitializeList event, Emitter<CommonListState> emit) {
    emit(
      state.copyWith(
        allItems: event.data,
        filteredItems: event.data,
        selectedItem: event.selectedItem,
        multipleSelectedItems: event.multipleSelectedItems,
      ),
    );
  }

  void _onSearch(SearchTextChanged event, Emitter<CommonListState> emit) {
    final query = event.query.toLowerCase();
    final filtered = state.allItems.where((e) => e.toLowerCase().contains(query)).toList();
    emit(state.copyWith(filteredItems: filtered, searchQuery: event.query));
  }

  void _onSelect(SelectItem event, Emitter<CommonListState> emit) {
    if (event.isMultiSelect) {
      final updated = List<String>.from(state.multipleSelectedItems);
      if (updated.contains(event.item)) {
        updated.remove(event.item);
      } else {
        updated.add(event.item);
      }
      emit(state.copyWith(multipleSelectedItems: updated));
    } else {
      emit(state.copyWith(selectedItem: event.item));
    }
  }
}
