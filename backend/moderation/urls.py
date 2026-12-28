from django.urls import path

from . import views

urlpatterns = [
    path('reports/', views.submit),
    path('queue/', views.review),
    path('queue/<int:pk>/', views.decide),
    path('mine/', views.mine),
    path('mine/<int:pk>/', views.remove),
]
